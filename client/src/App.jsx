import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Home from "./pages/Home";
import VoiceClone from "./pages/VoiceClone";
import VideoCloning from "./pages/VideoCloning";

const PAGES = {
  home: Home,
  "voice-clone": VoiceClone,
  "video-cloning": VideoCloning,
};

export default function App() {
  const [page, setPage] = useState("home");
  const Page = PAGES[page] || Home;

  return (
    <div className="app-shell">
      <Sidebar active={page} onSelect={setPage} />
      <div className="content">
        <Page onNavigate={setPage} />
      </div>
    </div>
  );
}
