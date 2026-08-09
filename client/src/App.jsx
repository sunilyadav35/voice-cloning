import { useState } from "react";
import Home from "./pages/Home";
import VoiceClone from "./pages/VoiceClone";
import VideoCloning from "./pages/VideoCloning";
import VideoDubbing from "./pages/VideoDubbing";

const PAGES = {
  "voice-clone": VoiceClone,
  "video-cloning": VideoCloning,
  "video-dubbing": VideoDubbing,
};

export default function App() {
  const [page, setPage] = useState("home");

  if (page === "home") {
    return <Home onNavigate={setPage} />;
  }

  const Page = PAGES[page] || VoiceClone;
  return <Page onNavigate={setPage} />;
}
