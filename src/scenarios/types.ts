import type { ObjectType } from "../sim/objects";

export type ObserverModeId = "FREECAM" | "HOVER" | "FREEFALL" | "ORBIT";
export type ScenarioPanelId = "nav" | "penrose" | "lightcone" | "lensinglab" | "clocks";

export interface ScenarioDef {
  id: string;
  title: string;
  summary: string;
  thumbnail?: string;
  start: {
    r: number;
    viewTowardHole: boolean;
    /** Start above the hole on +Y, level (looking along the horizon), so mouse yaw keeps the
     * horizon level. Overrides viewTowardHole. */
    levelView?: boolean;
    observerMode: ObserverModeId;
    paused: boolean;
    simSpeed: number;
  };
  allowedModes: ObserverModeId[];
  features: {
    disk: boolean;
    avatar: boolean;
    objects: boolean;
    panels: ScenarioPanelId[];
    skyGrid: boolean;
    hud: "minimal" | "full";
    /** Pulsing home beacon at infinity (BEACON in config). */
    beacon?: boolean;
    /** Real time = ship proper time: the outside world runs dt/dτ faster while hovering. */
    timeWarp?: boolean;
    /** Photon-sphere self-view: delayed pilot figure, lamp flash, zoom, radius slider (See Yourself). */
    selfView?: boolean;
  };
  params?: {
    diskInclinationDeg?: number;
    /** Overrides the mass-derived tidal K. Prefer setting blackHole instead. */
    tidalK?: number;
    /** BLACK_HOLES id to switch to when this scenario loads; omitted = keep current. */
    blackHole?: string;
    diskSpinSign?: 1 | -1;
    skyId?: string;
    /** Throw-controls type selected when the scenario loads (defaults to "astronaut"). */
    defaultObjectType?: ObjectType;
  };
  briefing: {
    intro: string;
    tryThis: string[];
    notice: string[];
  };
}

export interface ScenarioHost {
  applyScenario(scenario: ScenarioDef): void;
}
