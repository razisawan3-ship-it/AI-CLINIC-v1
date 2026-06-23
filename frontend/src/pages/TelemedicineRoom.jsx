import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api, API } from "@/lib/api";
import { Video, VideoOff, Mic, MicOff, Phone, Send, Paperclip, MessageSquare, X, Users, Loader2 } from "lucide-react";
import { toast, Toaster } from "sonner";

const ICE = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:global.stun.twilio.com:3478" },
  ],
};

export default function TelemedicineRoom() {
  const { sid } = useParams();
  const nav = useNavigate();
  const [session, setSession] = useState(null);
  const [self, setSelf] = useState(null);
  const [remotes, setRemotes] = useState({}); // uid -> {name, role, stream}
  const [chat, setChat] = useState([]);
  const [chatText, setChatText] = useState("");
  const [chatOpen, setChatOpen] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [connected, setConnected] = useState(false);

  const localVideoRef = useRef(null);
  const localStream = useRef(null);
  const pcs = useRef({}); // uid -> RTCPeerConnection
  const ws = useRef(null);
  const fileInput = useRef(null);

  // Load session + WS token + history
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/telemed/sessions/${sid}`);
        setSession(data);
        const { data: history } = await api.get(`/telemed/sessions/${sid}/chat`);
        setChat(history);
        await join(data.ws_token);
      } catch (e) {
        toast.error("Session not found");
        nav("/telemedicine");
      }
    })();
    return () => leave();
    // eslint-disable-next-line
  }, [sid]);

  const join = async (token) => {
    try {
      localStream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (localVideoRef.current) localVideoRef.current.srcObject = localStream.current;
    } catch {
      toast.error("Camera / microphone permission denied");
    }

    const wsUrl = API.replace(/^http/, "ws") + `/telemed/ws/${sid}?token=${encodeURIComponent(token)}`;
    const sock = new WebSocket(wsUrl);
    ws.current = sock;
    sock.onopen = () => setConnected(true);
    sock.onclose = () => setConnected(false);
    sock.onerror = () => toast.error("Connection error");

    sock.onmessage = async (ev) => {
      let msg; try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.type === "joined") {
        setSelf(msg.self);
        // create offers to existing peers
        for (const peerId of msg.peers) await makeOffer(peerId);
      } else if (msg.type === "peer-joined") {
        // we'll create offer; the joining peer will answer
        await makeOffer(msg.uid, { name: msg.name, role: msg.role });
        setRemotes((r) => ({ ...r, [msg.uid]: { ...(r[msg.uid] || {}), name: msg.name, role: msg.role } }));
      } else if (msg.type === "peer-left") {
        closePeer(msg.uid);
      } else if (msg.type === "offer") {
        await handleOffer(msg);
      } else if (msg.type === "answer") {
        const pc = pcs.current[msg.from];
        if (pc) await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      } else if (msg.type === "ice") {
        const pc = pcs.current[msg.from];
        if (pc && msg.candidate) {
          try { await pc.addIceCandidate(msg.candidate); } catch (e) { /* */ }
        }
      } else if (msg.type === "chat") {
        setChat((c) => [...c, msg]);
      }
    };
  };

  const makePc = (uid) => {
    const pc = new RTCPeerConnection(ICE);
    if (localStream.current) {
      for (const tr of localStream.current.getTracks()) pc.addTrack(tr, localStream.current);
    }
    pc.onicecandidate = (e) => {
      if (e.candidate && ws.current?.readyState === 1) {
        ws.current.send(JSON.stringify({ type: "ice", to: uid, candidate: e.candidate }));
      }
    };
    pc.ontrack = (e) => {
      setRemotes((r) => ({ ...r, [uid]: { ...(r[uid] || {}), stream: e.streams[0] } }));
    };
    pcs.current[uid] = pc;
    return pc;
  };

  const makeOffer = async (uid, meta = {}) => {
    if (pcs.current[uid]) return;
    const pc = makePc(uid);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    ws.current?.send(JSON.stringify({ type: "offer", to: uid, sdp: offer }));
    setRemotes((r) => ({ ...r, [uid]: { ...(r[uid] || {}), ...meta } }));
  };

  const handleOffer = async (msg) => {
    const uid = msg.from;
    let pc = pcs.current[uid];
    if (!pc) pc = makePc(uid);
    await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    ws.current?.send(JSON.stringify({ type: "answer", to: uid, sdp: answer }));
    setRemotes((r) => ({ ...r, [uid]: { ...(r[uid] || {}), name: msg.from_name } }));
  };

  const closePeer = (uid) => {
    pcs.current[uid]?.close();
    delete pcs.current[uid];
    setRemotes((r) => { const x = { ...r }; delete x[uid]; return x; });
  };

  const leave = () => {
    try { ws.current?.send(JSON.stringify({ type: "leave" })); } catch { /* */ }
    try { ws.current?.close(); } catch { /* */ }
    Object.keys(pcs.current).forEach(closePeer);
    localStream.current?.getTracks().forEach((t) => t.stop());
    localStream.current = null;
  };

  const endCall = async () => {
    leave();
    try { await api.post(`/telemed/sessions/${sid}/end`); } catch { /* */ }
    nav("/telemedicine");
  };

  const toggleMic = () => {
    const tr = localStream.current?.getAudioTracks()[0];
    if (tr) { tr.enabled = !tr.enabled; setMicOn(tr.enabled); }
  };
  const toggleCam = () => {
    const tr = localStream.current?.getVideoTracks()[0];
    if (tr) { tr.enabled = !tr.enabled; setCamOn(tr.enabled); }
  };

  const sendChat = () => {
    const t = chatText.trim();
    if (!t || ws.current?.readyState !== 1) return;
    ws.current.send(JSON.stringify({ type: "chat", text: t }));
    setChatText("");
  };

  const sendFile = async (file) => {
    if (!file) return;
    const fd = new FormData(); fd.append("file", file);
    try {
      const { data } = await api.post("/files/upload", fd, { headers: { "Content-Type": "multipart/form-data" } });
      ws.current?.send(JSON.stringify({
        type: "file", file_id: data.id, filename: file.name, content_type: file.type, size: file.size,
      }));
      toast.success("File shared");
    } catch { toast.error("Upload failed"); }
  };

  if (!session) {
    return <div className="min-h-screen grid place-items-center bg-foreground text-white"><Loader2 className="size-6 animate-spin" /></div>;
  }

  const remoteList = Object.entries(remotes);
  const gridCols = remoteList.length <= 1 ? "grid-cols-1" : remoteList.length <= 3 ? "grid-cols-2" : "grid-cols-3";

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white grid grid-rows-[auto_1fr_auto]" data-testid="telemed-room">
      <Toaster position="top-right" richColors theme="dark" />
      <header className="px-6 py-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-xl gradient-brand grid place-items-center font-bold">AC</div>
          <div>
            <div className="font-semibold">{session.title}</div>
            <div className="text-xs text-white/60 flex items-center gap-1.5"><span className={`size-1.5 rounded-full ${connected ? "bg-emerald-400" : "bg-white/40"} ${connected ? "animate-pulse" : ""}`} /> {connected ? "Connected" : "Connecting…"}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/70"><Users className="size-4" /> {remoteList.length + 1} participant{remoteList.length === 0 ? "" : "s"}</div>
      </header>

      <main className="flex">
        <section className="flex-1 p-6 grid place-items-center bg-[#080B12]">
          <div className={`w-full max-w-6xl grid ${gridCols} gap-4`}>
            {remoteList.length === 0 ? (
              <RemoteTile self placeholder name="Waiting for the other participant…" />
            ) : (
              remoteList.map(([uid, r]) => <RemoteTile key={uid} stream={r.stream} name={r.name} role={r.role} />)
            )}
          </div>
        </section>

        {chatOpen && (
          <aside className="w-80 border-l border-white/10 flex flex-col bg-[#0B0F19]">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="font-semibold flex items-center gap-2"><MessageSquare className="size-4" /> Chat</div>
              <button onClick={() => setChatOpen(false)} className="size-7 rounded-lg hover:bg-white/10"><X className="size-4 mx-auto" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin">
              {chat.map((m) => (
                <div key={m.id} className={`max-w-[90%] ${m.user_id === self?.uid ? "ml-auto" : ""}`}>
                  <div className="text-[10px] text-white/50 mb-0.5">{m.name} · {new Date(m.at).toLocaleTimeString()}</div>
                  <div className={`px-3 py-2 rounded-2xl text-sm ${m.user_id === self?.uid ? "bg-primary text-white" : "bg-white/10"}`}>
                    {m.kind === "file" ? (
                      <a href={`${API}/files/${m.file_id}/download`} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-white underline">
                        <Paperclip className="size-3.5" /> {m.filename}
                      </a>
                    ) : m.text}
                  </div>
                </div>
              ))}
              {chat.length === 0 && <div className="text-xs text-white/50 text-center py-8">Say hi to start the conversation.</div>}
            </div>
            <div className="border-t border-white/10 p-3">
              <div className="flex items-center gap-2 bg-white/10 rounded-xl p-1.5">
                <input value={chatText} onChange={(e) => setChatText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendChat()} placeholder="Message…" className="flex-1 bg-transparent text-sm px-2 focus:outline-none" data-testid="tm-chat-input" />
                <button onClick={() => fileInput.current?.click()} className="size-8 rounded-lg hover:bg-white/10" title="Attach file" data-testid="tm-file-btn"><Paperclip className="size-4" /></button>
                <input ref={fileInput} type="file" hidden onChange={(e) => sendFile(e.target.files?.[0])} />
                <button onClick={sendChat} disabled={!chatText.trim()} className="size-8 rounded-lg bg-primary disabled:opacity-50" data-testid="tm-chat-send"><Send className="size-4 mx-auto" /></button>
              </div>
            </div>
          </aside>
        )}
      </main>

      <footer className="p-5 flex items-center justify-center gap-3 border-t border-white/10">
        <div className="flex-1 max-w-md flex items-center gap-2 mx-auto">
          <div className="relative size-16 rounded-xl overflow-hidden bg-black">
            <video ref={localVideoRef} autoPlay muted playsInline className="size-full object-cover" />
            <div className="absolute bottom-1 left-1 text-[10px] bg-black/60 px-1.5 py-0.5 rounded">You</div>
          </div>
          <button onClick={toggleMic} className={`size-12 rounded-full grid place-items-center ${micOn ? "bg-white/10 hover:bg-white/15" : "bg-rose-500/80"}`} data-testid="tm-mic-btn">{micOn ? <Mic className="size-5" /> : <MicOff className="size-5" />}</button>
          <button onClick={toggleCam} className={`size-12 rounded-full grid place-items-center ${camOn ? "bg-white/10 hover:bg-white/15" : "bg-rose-500/80"}`} data-testid="tm-cam-btn">{camOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}</button>
          <button onClick={() => setChatOpen(!chatOpen)} className="size-12 rounded-full grid place-items-center bg-white/10 hover:bg-white/15" data-testid="tm-chat-toggle"><MessageSquare className="size-5" /></button>
          <button onClick={endCall} className="h-12 px-5 rounded-full bg-rose-500 hover:bg-rose-600 inline-flex items-center gap-2 font-semibold" data-testid="tm-end-btn"><Phone className="size-4 rotate-[135deg]" /> Leave</button>
        </div>
      </footer>
    </div>
  );
}

function RemoteTile({ stream, name, role, self, placeholder }) {
  const vref = useRef(null);
  useEffect(() => { if (vref.current && stream) vref.current.srcObject = stream; }, [stream]);
  return (
    <div className="relative aspect-video rounded-3xl overflow-hidden bg-black/60 border border-white/10">
      {placeholder ? (
        <div className="size-full grid place-items-center text-white/60 text-sm">{name}</div>
      ) : (
        <video ref={vref} autoPlay playsInline className="size-full object-cover" />
      )}
      <div className="absolute bottom-2 left-2 px-2 py-1 rounded-lg bg-black/55 text-xs flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" /> {name || "Participant"}{role ? ` · ${role}` : ""}
      </div>
    </div>
  );
}
