"""Doctor finder via OpenStreetMap Overpass + Nominatim. Provider-abstracted."""
import httpx
import math
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, Query
from core import get_current_user, audit, logger
from models import NearbyQueryIn

router = APIRouter(prefix="/doctors", tags=["doctors"])

OVERPASS_URLS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass.osm.ch/api/interpreter",
]
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
REVERSE_URL = "https://nominatim.openstreetmap.org/reverse"
UA = "AI-Clinic/1.0 (https://example.com)"


def haversine(lat1, lng1, lat2, lng2) -> float:
    R = 6371000.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


# ---------- Provider Interface (open street map implementation) ----------
class OSMProvider:
    @staticmethod
    async def geocode(query: str):
        async with httpx.AsyncClient(timeout=15.0) as cli:
            r = await cli.get(NOMINATIM_URL,
                              params={"q": query, "format": "json", "limit": 5},
                              headers={"User-Agent": UA})
            r.raise_for_status()
            return r.json()

    @staticmethod
    async def reverse(lat: float, lng: float):
        async with httpx.AsyncClient(timeout=15.0) as cli:
            r = await cli.get(REVERSE_URL,
                              params={"lat": lat, "lon": lng, "format": "json"},
                              headers={"User-Agent": UA})
            r.raise_for_status()
            return r.json()

    @staticmethod
    async def nearby(lat: float, lng: float, radius_m: int, kind: str):
        kind_map = {
            "hospital": 'amenity=hospital',
            "clinic": 'amenity=clinic',
            "doctor": 'amenity=doctors',
            "pharmacy": 'amenity=pharmacy',
            "any": 'amenity~"hospital|clinic|doctors|pharmacy"',
        }
        flt = kind_map.get(kind, kind_map["any"])
        body = f'[out:json][timeout:25];(nwr[{flt}](around:{radius_m},{lat},{lng}););out center 60;'

        data = None
        last_err = None
        for url in OVERPASS_URLS:
            try:
                async with httpx.AsyncClient(timeout=25.0) as cli:
                    r = await cli.post(url, data={"data": body}, headers={"User-Agent": UA})
                    r.raise_for_status()
                    data = r.json()
                    break
            except Exception as e:
                last_err = e
                logger.warning(f"Overpass mirror failed ({url}): {e}")
                continue
        if data is None:
            raise RuntimeError(f"All Overpass mirrors failed: {last_err}")

        results = []
        for el in data.get("elements", []):
            elat = el.get("lat") or (el.get("center") or {}).get("lat")
            elng = el.get("lon") or (el.get("center") or {}).get("lon")
            if elat is None or elng is None:
                continue
            tags = el.get("tags", {})
            name = tags.get("name") or tags.get("operator") or tags.get("amenity", "Healthcare facility").title()
            amenity = tags.get("amenity", "")
            results.append({
                "id": f"osm_{el.get('type')}_{el.get('id')}",
                "name": name,
                "kind": amenity,
                "lat": elat,
                "lng": elng,
                "distance_m": int(haversine(lat, lng, elat, elng)),
                "address": ", ".join(filter(None, [
                    tags.get("addr:housenumber"),
                    tags.get("addr:street"),
                    tags.get("addr:city"),
                ])) or tags.get("addr:full"),
                "phone": tags.get("phone") or tags.get("contact:phone"),
                "website": tags.get("website") or tags.get("contact:website"),
                "specialty": tags.get("healthcare:speciality") or tags.get("healthcare"),
                "opening_hours": tags.get("opening_hours"),
                "source": "openstreetmap",
            })
        results.sort(key=lambda x: x["distance_m"])
        return results[:50]


@router.get("/geocode")
async def geocode(q: str = Query(..., min_length=2), user: dict = Depends(get_current_user)):
    try:
        items = await OSMProvider.geocode(q)
    except Exception as e:
        logger.error(f"Geocode error: {e}")
        raise HTTPException(503, "Geocoding service unavailable")
    return [
        {"display_name": x.get("display_name"), "lat": float(x["lat"]), "lng": float(x["lon"]),
         "type": x.get("type"), "importance": x.get("importance")}
        for x in items
    ]


@router.get("/reverse")
async def reverse(lat: float, lng: float, user: dict = Depends(get_current_user)):
    try:
        data = await OSMProvider.reverse(lat, lng)
    except Exception as e:
        logger.error(f"Reverse geocode error: {e}")
        raise HTTPException(503, "Geocoding service unavailable")
    return {"display_name": data.get("display_name"), "address": data.get("address", {})}


@router.post("/nearby")
async def nearby(body: NearbyQueryIn, user: dict = Depends(get_current_user)):
    try:
        items = await OSMProvider.nearby(body.lat, body.lng, body.radius_m, body.kind)
    except Exception as e:
        logger.error(f"Overpass error: {e}")
        raise HTTPException(503, "Doctor finder service temporarily unavailable")
    await audit(user["user_id"], "doctors.nearby", "", {"lat": body.lat, "lng": body.lng, "count": len(items)})
    return items


@router.get("/directions-url")
async def directions_url(from_lat: float, from_lng: float, to_lat: float, to_lng: float,
                         user: dict = Depends(get_current_user)):
    """Return OSRM directions URL (real, no key)."""
    return {
        "osrm": f"https://router.project-osrm.org/route/v1/driving/{from_lng},{from_lat};{to_lng},{to_lat}?overview=full&geometries=geojson",
        "osm_link": f"https://www.openstreetmap.org/directions?from={from_lat},{from_lng}&to={to_lat},{to_lng}",
    }
