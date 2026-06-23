import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/index.css";
import App from "@/App";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

const root = ReactDOM.createRoot(document.getElementById("root"));
// Note: React.StrictMode removed because react-leaflet 4.x re-initialises the
// Leaflet map under double-invoked effects, which breaks Doctor Finder.
root.render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>
);
