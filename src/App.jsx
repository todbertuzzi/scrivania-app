import { iptT } from './utils/i18n';
import React, { useCallback, useMemo, useRef, useState } from "react";
import { LuUsers } from "react-icons/lu";
import Plancia from "./components/Plancia";
import SidebarUtenti from "./components/SidebarUtenti";
import BarraCarte from "./components/BarraCarte";
import { useSharedState } from "./hooks/useSharedState";
import {
  DndContext,
  useSensor,
  useSensors,
  PointerSensor,
  TouchSensor,
} from "@dnd-kit/core";
import "./App.css";
import { getAssetPath } from "./utils/paths";
import { getDeckById, normalizeDeckId } from "./data/decks";
import bgVerde from "./assets/bgs/background_verde.jpg";
import bgLegno from "./assets/bgs/background_legno.jpg";
const isLocalEnv =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.port !== "");

const LOCAL_BACKGROUNDS = [bgVerde, bgLegno];
const REMOTE_BACKGROUNDS = [
  "bgs/background_verde.jpg",
  "bgs/background_legno.jpg",
];
const BACKGROUND_COUNT = LOCAL_BACKGROUNDS.length;

const App = () => {
  const {
    sessionData,
    sessionSettings,
    role,
    permissions,
    sessionId,
    accessRevoked,
    isInitialized,
    initError,
    updateCards,
    updatePlancia,
    moveCard,
    rotateCard,
    scaleCard,
    scheduleSave,
  } = useSharedState();

  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const sidebarOpenRef = useRef(null);
  const sidebarCloseRef = useRef(null);
  const openSidebar = () => {
    setIsSidebarOpen(true);
    requestAnimationFrame(() => sidebarCloseRef.current?.focus());
  };
  const closeSidebar = () => {
    setIsSidebarOpen(false);
    requestAnimationFrame(() => sidebarOpenRef.current?.focus());
  };
  const [isCardsTrayOpen, setIsCardsTrayOpen] = useState(true);
  const [backgroundIndex, setBackgroundIndex] = useState(0);

  const currentBackground = useMemo(() => {
    if (isLocalEnv) {
      return LOCAL_BACKGROUNDS[backgroundIndex];
    }
    return getAssetPath(REMOTE_BACKGROUNDS[backgroundIndex]);
  }, [backgroundIndex]);

  const activeDeckId = useMemo(
    () => normalizeDeckId(sessionSettings?.mazzoId),
    [sessionSettings?.mazzoId]
  );

  const activeDeck = useMemo(() => getDeckById(activeDeckId), [activeDeckId]);

  // Configurazione sensori per dnd-kit
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    })
  );

  const aggiungiCarta = useCallback(
    (carta) => {
      if (!permissions.canSpawn) {
        console.log("Non hai i permessi per aggiungere carte");
        return;
      }

      const nuovaCarta = {
        ...carta,
        mazzoId: activeDeck.id,
        templateId: carta.templateId || carta.id,
        isFront: false,
        retro: carta.img,
      };

      const nuoveCarte = [...sessionData.carte, nuovaCarta];
      updateCards(nuoveCarte);
      scheduleSave('spawn', 150);
    },
    [activeDeck.id, permissions.canSpawn, scheduleSave, sessionData.carte, updateCards]
  );

  const aggiornaPosizione = useCallback(
    (id, x, y) => {
      if (!permissions.canWrite) return;
      moveCard(id, x, y);
    },
    [moveCard, permissions.canWrite]
  );

  const rimuoviCarta = useCallback(
    (id) => {
      if (!permissions.canRemove) {
        console.log("Non hai i permessi per rimuovere carte");
        return;
      }

      const nuoveCarte = sessionData.carte.filter((c) => c.id !== id);
      updateCards(nuoveCarte);
      scheduleSave('remove', 150);
    },
    [permissions.canRemove, scheduleSave, sessionData.carte, updateCards]
  );

  const aggiornaAngolo = useCallback(
    (id, nuovoAngolo) => {
      if (!permissions.canWrite) return;

      const normalizzato = ((nuovoAngolo % 360) + 360) % 360;
      rotateCard(id, normalizzato);
    },
    [permissions.canWrite, rotateCard]
  );

  const aggiornaScala = useCallback(
    (id, nuovaScala) => {
      if (!permissions.canWrite) return;

      const scalaLimitata = Math.min(Math.max(nuovaScala, 0.5), 3.0);
      scaleCard(id, scalaLimitata);
    },
    [permissions.canWrite, scaleCard]
  );

  const giraCarta = useCallback(
    (id) => {
      if (!permissions.canWrite) {
        console.log("Non hai i permessi per girare le carte");
        return;
      }

      const nuoveCarte = sessionData.carte.map((carta) => {
        if (carta.id !== id) return carta;

        return {
          ...carta,
          isFront: !carta.isFront,
          retro: carta.retro || carta.img,
        };
      });

      updateCards(nuoveCarte);
      scheduleSave('flip', 200);
    },
    [permissions.canWrite, scheduleSave, sessionData.carte, updateCards]
  );

  // Gestori dnd-kit
  const handleDragStart = useCallback(() => {
    if (!permissions.canWrite) return;
  }, [permissions.canWrite]);

  const handleDragEnd = useCallback(
    (event) => {
      if (!permissions.canWrite) return;

      const { active, delta } = event;

      if (!delta) return;

      const carta = sessionData.carte.find((c) => c.id === active.id);
      if (carta) {
        const nuovaX = (carta.x ?? 100) + delta.x;
        const nuovaY = (carta.y ?? 100) + delta.y;
        aggiornaPosizione(active.id, nuovaX, nuovaY);
        scheduleSave('drag', 150);
      }
    },
    [permissions.canWrite, scheduleSave, sessionData.carte, aggiornaPosizione]
  );

  const handleCycleBackground = useCallback(() => {
    setBackgroundIndex((prev) => (prev + 1) % BACKGROUND_COUNT);
  }, []);

  if (!isInitialized) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-lg">{iptT("Caricamento sessione...")}</div>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="flex items-center justify-center h-screen p-6">
        <div className="max-w-xl w-full bg-white rounded-lg shadow p-6">
          <div className="text-lg font-semibold mb-2">{iptT("Errore avvio scrivania")}</div>
          <div className="text-sm text-gray-700 whitespace-pre-wrap mb-4">{String(initError)}</div>
          <button
            className="px-3 py-2 rounded bg-gray-900 text-white text-sm"
            onClick={() => window.location.reload()}
          >{iptT("Ricarica")}</button>
        </div>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div
        className="scrivania-workspace flex h-screen bg-gray-100"
        style={{
          backgroundImage: `url(${currentBackground})`,
          backgroundSize: "cover",
          backgroundPosition: "center center",
          backgroundRepeat: "no-repeat",
        }}
      >
        {accessRevoked && (
          <div className="absolute inset-0 z-[100] bg-black/50 flex items-center justify-center p-6">
            <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full">
              <div className="text-lg font-semibold mb-2">{iptT("Accesso revocato")}</div>
              <div className="text-sm text-gray-600 mb-4">{iptT("Il proprietario della sessione ha revocato i tuoi permessi. Ricarica la pagina o contatta l’admin.")}</div>
              <button
                className="px-3 py-2 rounded bg-gray-900 text-white text-sm"
                onClick={() => window.location.reload()}
              >{iptT("Ricarica")}</button>
            </div>
          </div>
        )}

        {/* Indicatore ruolo utente */}
        <div className="absolute top- left-2 z-50 bg-white px-3 py-1 rounded shadow">
          <span
            className={`font-semibold ${
              role === "admin" ? "text-green-600" : role === "editor" ? "text-blue-600" : "text-gray-600"
            }`}
          >
            {role === "admin" ? iptT("Admin") : role === "editor" ? iptT("Editor") : iptT("Viewer")}
          </span>
        </div>

        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <div className="planciaHolder flex flex-col">
            <div className="flex-1 p-0 overflow-hidden">
              <Plancia
                carte={sessionData.carte}
                onUpdatePosizione={aggiornaPosizione}
                onRimuovi={rimuoviCarta}
                onRuota={aggiornaAngolo}
                onScala={aggiornaScala}
                onGiraCarta={giraCarta}
                onUpdatePlancia={updatePlancia}
                planciaZoom={sessionData.planciaZoom}
                planciaPosition={sessionData.planciaPosition}
                canWrite={permissions.canWrite}
                canSpawn={permissions.canSpawn}
                canRemove={permissions.canRemove}
                isCardsTrayOpen={isCardsTrayOpen}
                onToggleCardsTray={() => setIsCardsTrayOpen((prev) => !prev)}
                onScheduleSave={scheduleSave}
                onCycleBackground={handleCycleBackground}
                activeDeckId={activeDeck.id}
              />
            </div>

            {/* Barra carte per creatore ed editor autorizzati, interna alla plancia */}
            {permissions.canSpawn && isCardsTrayOpen && (
              <div className="barraCarte">
                <div className="barraCarte-tray absolute z-10 bg-white-80 rounded-[32px] shadow border border-gray-200 px-4 py-3">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-gray-600">{iptT("Mazzo:")}{" "}{activeDeck.label} · {activeDeck.description}
                  </div>
                  <BarraCarte deckId={activeDeck.id} onAggiungiCarta={aggiungiCarta} />
                </div>
              </div>
            )}
          </div>
        </div>

        {!isSidebarOpen && (
          <button
            ref={sidebarOpenRef}
            type="button"
            className="scrivania-sidebar-open"
            onClick={openSidebar}
            aria-label={iptT("Apri pannello partecipanti")}
            aria-controls="scrivania-members-panel"
            aria-expanded="false"
          >
            <LuUsers size={18} aria-hidden="true" />{iptT("Partecipanti")}</button>
        )}
        <aside
          id="scrivania-members-panel"
          className={`scrivania-sidebar ${isSidebarOpen ? 'is-open' : ''}`}
          aria-label={iptT("Partecipanti alla scrivania")}
          aria-hidden={!isSidebarOpen}
          inert={!isSidebarOpen}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              closeSidebar();
            }
          }}
        >
          <SidebarUtenti
            sessionId={sessionId}
            permissions={permissions}
            role={role}
            onClose={closeSidebar}
            closeButtonRef={sidebarCloseRef}
          />
        </aside>
      </div>
    </DndContext>
  );
};

export default App;
