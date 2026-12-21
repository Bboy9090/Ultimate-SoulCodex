type AnyRecord = Record<string, unknown>;

const CENTER_NAMES = ["Head","Ajna","Throat","G","Heart","Spleen","Solar Plexus","Sacral","Root"] as const;

function finiteNumber(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test(value.trim()))) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
function gateInteger(value:unknown):number|null {
  if (typeof value === "string" && !/^\d{1,2}$/.test(value.trim())) return null;
  const number=finiteNumber(value);
  return number!==null&&Number.isInteger(number)&&number>=1&&number<=64?number:null;
}
function lineInteger(value:unknown):number|null {
  if (typeof value === "string" && !/^[1-6]$/.test(value.trim())) return null;
  const number=finiteNumber(value);
  return number!==null&&Number.isInteger(number)&&number>=1&&number<=6?number:null;
}

export function normalizeHumanDesignCenters(value: unknown): { defined: string[]; undefined: string[] } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { defined: [], undefined: [] };
  const centers = value as AnyRecord;
  const defined: string[] = [], undefinedCenters: string[] = [];
  if (Array.isArray(centers.defined) || Array.isArray(centers.undefined)) {
    const a = Array.isArray(centers.defined) ? centers.defined : [];
    const b = Array.isArray(centers.undefined) ? centers.undefined : [];
    for (const name of CENTER_NAMES) {
      if (a.includes(name) && !b.includes(name)) defined.push(name);
      if (b.includes(name) && !a.includes(name)) undefinedCenters.push(name);
    }
  } else for (const name of CENTER_NAMES) {
    const row = Object.hasOwn(centers,name) ? centers[name] : null;
    if (!row || typeof row !== "object") continue;
    if ((row as AnyRecord).defined === true) defined.push(name);
    if ((row as AnyRecord).defined === false) undefinedCenters.push(name);
  }
  return { defined, undefined: undefinedCenters };
}

export function humanDesignDefinedChannels(values: unknown): unknown[] {
  if (!Array.isArray(values)) return [];
  return values.filter((value) => {
    if (typeof value === "string") return Boolean(value.trim());
    if (!value || typeof value !== "object") return false;
    const defined = (value as AnyRecord).defined;
    return defined === undefined ? true : defined === true;
  });
}

export function humanDesignChannelLabel(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return String(value ?? "").trim();

  const row = value as AnyRecord;
  const gates = Array.isArray(row.gates)
    ? row.gates.map(finiteNumber).filter((gate): gate is number => gate !== null)
    : [];
  const gatePair = gates.length === 2 ? gates.sort((a, b) => a - b).join("-") : "";
  const key = typeof row.key === "string" ? row.key.trim() : "";
  const name = typeof row.name === "string" ? row.name.trim() : "";
  return [gatePair || key, name].filter(Boolean).join(" · ") || "Structured channel";
}

/** Accept exact gate integers or an explicit gate.line token. Never truncate
 * arbitrary decimal values or coerce null, booleans, arrays or blank strings. */
export function humanDesignGateNumber(value: unknown): number | null {
  if (typeof value === "string") {
    const match = /^(\d{1,2})\.([1-6])$/.exec(value.trim());
    if (match) return gateInteger(match[1]);
  }
  const primitive = gateInteger(value);
  if (primitive !== null) return primitive;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as AnyRecord;
  const gate = gateInteger(row.gate ?? row.number ?? row.id);
  if (gate === null || (Object.hasOwn(row,"line") && lineInteger(row.line)===null)) return null;
  return gate;
}

export function humanDesignGateLabel(value: unknown): string {
  const gate = humanDesignGateNumber(value);
  if (gate === null) return "";
  if (typeof value === "string") {
    const line = /^(\d{1,2})\.([1-6])$/.exec(value.trim())?.[2];
    return line ? `${gate}.${line}` : String(gate);
  }
  if (typeof value === "number") return String(gate);
  const row = value as AnyRecord;
  const line = lineInteger(row.line);
  const name = typeof row.name === "string" ? row.name.trim() : "";
  return [line === null ? String(gate) : `${gate}.${line}`, name].filter(Boolean).join(" · ");
}

export function humanDesignListLabel(
  values: unknown,
  kind: "channel" | "gate",
  emptyLabel = "None resolved",
): string {
  const normalizedValues = kind === "channel" ? humanDesignDefinedChannels(values) : Array.isArray(values) ? values : [];
  if (normalizedValues.length === 0) return emptyLabel;
  const formatter = kind === "channel" ? humanDesignChannelLabel : humanDesignGateLabel;
  return normalizedValues.map(formatter).filter(Boolean).join(", ") || emptyLabel;
}
