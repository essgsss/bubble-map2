import { useEffect } from 'react';
import Header from './components/Header';
import MapCanvas from './components/MapCanvas';
import ToolRail from './components/ToolRail';
import ExploreNav from './components/ExploreNav';
import PropertiesPanel from './components/PropertiesPanel';
import LabelEditor from './components/LabelEditor';
import CanvasOverlays from './components/CanvasOverlays';
import ImportDialog from './components/ImportDialog';
import DetailsPanel from './components/DetailsPanel';
import ShareDialog from './components/ShareDialog';
import Gate from './components/Gate';
import HomePage from './components/HomePage';
import SignIn from './components/SignIn';
import StatusPage from './components/StatusPage';
import { boot } from './boot';

/**
 * The interface is rendered once by React; boot() then decides what this visit is
 * (share link, connection check, sign-in or the owner's app) and the map engine takes
 * over the canvas and controls (it updates them directly, so React never re-renders them).
 */
export default function App() {
  useEffect(() => { boot(); }, []);
  return (
    <>
      <Header />
      <main id="stage" data-tool="select">
        <MapCanvas />
        <ToolRail />
        <ExploreNav />
        <PropertiesPanel />
        <LabelEditor />
        <CanvasOverlays />
        <DetailsPanel />
      </main>
      <ImportDialog />
      <HomePage />
      <ShareDialog />
      <SignIn />
      <StatusPage />
      <Gate />
    </>
  );
}
