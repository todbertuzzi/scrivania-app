import { iptT } from '../utils/i18n';
import React, { useEffect, useMemo, useRef } from "react";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Card } from "./ui/Card";
import CardControls from "./CardControls";
import { getCardLayout } from "../data/decks";

const CartaDraggable = ({
  carta,
  planciaZoom,
  controlliVisibili,
  setControlliVisibili,
  onRimuovi,
  cardRefs,
  getCardFrontImage,
  handleGiraCarta,
  isPanning,
  rotazioneInCorso,
  scalaInCorso,
  onStartRotation,
  onStartScale,
  canWrite,
  canRemove,
  activeDeckId,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: carta.id,
    disabled: !canWrite || rotazioneInCorso.current || scalaInCorso.current || isPanning,
  });

  const x = carta.x ?? 100;
  const y = carta.y ?? 100;
  const angle = Number.isFinite(Number(carta.angle)) ? Number(carta.angle) : 0;
  const scale = Number.isFinite(Number(carta.scale)) ? Number(carta.scale) : 1.0;
  const isActiveCard = controlliVisibili === carta.id;
  const cardLayout = useMemo(
    () => getCardLayout(carta.mazzoId, activeDeckId),
    [activeDeckId, carta.mazzoId]
  );
  const mediaFitClass = cardLayout.imageFit === "contain" ? "object-contain" : "object-cover";

  // Animazione low-impact per chi non può scrivere (viewer): ammorbidisce il “salto” tra snapshot.
  // Durata in base alla distanza spaziale tra stato precedente e nuovo.
  const prevPosRef = useRef(null);
  const transitionMs = useMemo(() => {
    if (canWrite) return 0;
    const prev = prevPosRef.current;
    if (!prev) return 0;

    const dx = Number(x) - Number(prev.x);
    const dy = Number(y) - Number(prev.y);
    const zoom = typeof planciaZoom === 'number' && planciaZoom > 0 ? planciaZoom : 1;
    const distancePx = Math.hypot(dx, dy) * zoom;

    const SPEED_PX_PER_SEC = 2200;
    const MIN_MS = 20;
    const MAX_MS = 220;

    const computed = (distancePx / SPEED_PX_PER_SEC) * 1000;
    const clamped = Math.max(MIN_MS, Math.min(MAX_MS, computed));
    return Math.round(clamped);
  }, [canWrite, planciaZoom, x, y]);

  useEffect(() => {
    prevPosRef.current = { x, y };
  }, [x, y]);

  // Rotazione: evita “giri lunghi” quando si passa vicino a 0/360.
  const prevAngleRef = useRef(null);
  const displayAngle = useMemo(() => {
    if (canWrite) return angle;
    const prev = prevAngleRef.current;
    if (typeof prev !== 'number') return angle;

    const candidates = [angle, angle + 360, angle - 360];
    let best = candidates[0];
    let bestDist = Math.abs(best - prev);
    for (let i = 1; i < candidates.length; i++) {
      const c = candidates[i];
      const d = Math.abs(c - prev);
      if (d < bestDist) {
        best = c;
        bestDist = d;
      }
    }
    return best;
  }, [angle, canWrite]);

  const rotateTransitionMs = useMemo(() => {
    if (canWrite) return 0;
    const prev = prevAngleRef.current;
    if (typeof prev !== 'number') return 0;

    const degDiff = Math.abs(displayAngle - prev);
    const SPEED_DEG_PER_SEC = 900;
    const MIN_MS = 20;
    const MAX_MS = 220;

    const computed = (degDiff / SPEED_DEG_PER_SEC) * 1000;
    const clamped = Math.max(MIN_MS, Math.min(MAX_MS, computed));
    return Math.round(clamped);
  }, [canWrite, displayAngle]);

  useEffect(() => {
    prevAngleRef.current = displayAngle;
  }, [displayAngle]);

  const style = {
    transform: CSS.Transform.toString(transform),
    position: "absolute",
    left: x,
    top: y,
    zIndex: isDragging ? 1200 : isActiveCard ? 1100 : 1,
    ...(canWrite
      ? {}
      : {
          transitionProperty: "left, top",
          transitionDuration: `${transitionMs}ms`,
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        }),
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="absolute"
      {...attributes}
      {...listeners}
      onMouseDown={() => {
        if (!canWrite && !canRemove) return;
        if (controlliVisibili !== carta.id) {
          setControlliVisibili(carta.id);
        }
      }}
    >
      <div
        style={{
          transform: `rotate(${displayAngle}deg) scale(${scale})`,
          transformOrigin: "center center",
          cursor: isDragging ? "grabbing" : "pointer",
          opacity: isDragging ? 0.5 : 1,
          ...(canWrite
            ? {}
            : {
                transitionProperty: "transform",
                transitionDuration: `${rotateTransitionMs}ms`,
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              }),
        }}
        ref={(el) => {
          cardRefs.current[carta.id] = el;
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (!canWrite && !canRemove) return;
          setControlliVisibili(carta.id);
        }}
        className="relative"
      >
        {controlliVisibili === carta.id && (canWrite || canRemove) && (
          <CardControls
            carta={carta}
            onRimuovi={onRimuovi}
            onStartRotation={onStartRotation}
            onStartScale={onStartScale}
            handleGiraCarta={handleGiraCarta}
            cardRefs={cardRefs}
            canWrite={canWrite}
            canRemove={canRemove}
          />
        )}

        <Card
          style={{
            width: `${cardLayout.frameWidth}px`,
            aspectRatio: cardLayout.aspectRatio,
            filter: isActiveCard
              ? "drop-shadow(0 12px 18px rgba(0, 0, 0, 0.28))"
              : "drop-shadow(0 6px 10px rgba(0, 0, 0, 0.18))",
          }}
          className={`bg-white overflow-hidden ${
            controlliVisibili === carta.id
              ? "ring-4 ring-blue-400 shadow-xl"
              : "shadow-lg"
          }`}
        >
          {carta.isFront ? (
            <img
              src={carta.frontImg || getCardFrontImage()}
              alt={iptT("Fronte carta")}
              className={`w-full h-full rounded pointer-events-none ${mediaFitClass}`}
            />
          ) : (
            <img
              src={carta.retro || carta.img}
              alt={iptT("Retro carta")}
              className={`w-full h-full rounded pointer-events-none ${mediaFitClass}`}
            />
          )}
        </Card>
      </div>
    </div>
  );
};

export default CartaDraggable;