export type SarChip = { id: string; file: string; category: "DARK_VESSEL" | "OIL_SLICK" | "NATURAL_LOOKALIKE" | "CLEAR_SECTOR"; width: 512; height: 512; target?: { x: number; y: number; radius: number }; windKnots?: number; note?: string };
export async function loadSarChips(): Promise<SarChip[]> {
  try {
    const response = await fetch("/sar-chips/manifest.json", { cache: "no-store" }); if (!response.ok) return [];
    const value: unknown = await response.json();
    return Array.isArray(value) ? value.filter((item): item is SarChip => !!item && typeof item === "object" && typeof (item as SarChip).id === "string" && typeof (item as SarChip).file === "string" && (item as SarChip).width === 512 && (item as SarChip).height === 512) : [];
  } catch { return []; }
}
