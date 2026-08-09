import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Home from "./pages/Home";
import VoiceClone from "./pages/VoiceClone";
import VideoCloning from "./pages/VideoCloning";

const PAGES = {
  "voice-clone": VoiceClone,
  "video-cloning": VideoCloning,
};

export default function App() {
  const [page, setPage] = useState("home");

  if (page === "home") {
    return <Home onNavigate={setPage} />;
  }

  const Page = PAGES[page] || VoiceClone;

  return (
    <div className="app-shell">
      <Sidebar active={page} onSelect={setPage} />
      <div className="content">
        <Page onNavigate={setPage} />
      </div>
    </div>
  );
}
