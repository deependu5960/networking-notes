"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/* MATH HELPERS                                                        */
/* ------------------------------------------------------------------ */

function parseV4(s: string): number[] | null {
  const parts = s.trim().split(".");
  if (parts.length !== 4) return null;
  const out: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n > 255) return null;
    out.push(n);
  }
  return out;
}

const v4 = (s: string): number[] => parseV4(s) ?? [0, 0, 0, 0];
const toNum = (o: number[]) => o[0] * 16777216 + o[1] * 65536 + o[2] * 256 + o[3];
const toDotted = (n: number) => [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join(".");
const fmt = (n: number) => n.toLocaleString("en-US");

function maskOctets(prefix: number): number[] {
  return [0, 1, 2, 3].map((i) => {
    const bits = Math.min(8, Math.max(0, prefix - 8 * i));
    return bits === 0 ? 0 : 256 - 2 ** (8 - bits);
  });
}

function classDefault(first: number): number | null {
  if (first <= 127) return 8;
  if (first <= 191) return 16;
  if (first <= 223) return 24;
  return null;
}

function calcSubnet(o: number[], prefix: number) {
  const hostBits = 32 - prefix;
  const size = 2 ** hostBits;
  const net = Math.floor(toNum(o) / size) * size;
  const bcast = net + size - 1;
  const mask = maskOctets(prefix);
  let usable: number;
  let first: number;
  let last: number;
  if (prefix === 32) {
    usable = 1;
    first = net;
    last = net;
  } else if (prefix === 31) {
    usable = 2;
    first = net;
    last = bcast;
  } else {
    usable = size - 2;
    first = net + 1;
    last = bcast - 1;
  }
  const def = classDefault(o[0]);
  const n = def === null ? null : prefix - def;
  const interesting = prefix === 0 || prefix % 8 === 0 ? null : Math.floor(prefix / 8);
  const increment = interesting === null ? null : 256 - mask[interesting];
  return { prefix, hostBits, size, net, bcast, mask, usable, first, last, def, n, interesting, increment };
}

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

const eightThings = [
  { n: 1, t: "Subnet mask", d: "Shows which bits are network and which are host.", c: "#22d3ee" },
  { n: 2, t: "Network", d: "How many subnets you get (2^N, N = new bits borrowed).", c: "#34d399" },
  { n: 3, t: "Host", d: "How many usable hosts per subnet (2^H − 2, H = off bits).", c: "#fbbf24" },
  { n: 4, t: "Block size", d: "The size of one subnet, including network-id and broadcast-id.", c: "#c084fc" },
  { n: 5, t: "Network-id", d: "The first address. It names the subnet and cannot be assigned.", c: "#10a37f" },
  { n: 6, t: "First valid host", d: "Comes just after the network-id.", c: "#60a5fa" },
  { n: 7, t: "Last valid host", d: "Comes just before the broadcast-id.", c: "#f0abfc" },
  { n: 8, t: "Broadcast-id", d: "The last address. It reaches every host in the subnet.", c: "#fb7185" },
];

const terms = [
  { t: "CIDR", c: "#22d3ee", pts: ["Classless Inter-Domain Routing.", "Writes the number of network bits with a slash, such as /26.", "An easy way to read the subnet mask and see the on bits and off bits.", "ISPs use it to assign IP space."] },
  { t: "Network-id", c: "#10a37f", pts: ["The common address for all users in a network.", "Used for routing and to build the routing table."] },
  { t: "Broadcast-id", c: "#fb7185", pts: ["Used to talk to all hosts in that network.", "Carries broadcast traffic."] },
  { t: "Host-id", c: "#fbbf24", pts: ["The logical identity of one device in the network."] },
  { t: "Block size", c: "#c084fc", pts: ["The size of the network, including network-id and broadcast-id.", "Identifies the complete range of the subnet."] },
  { t: "First and last valid host", c: "#60a5fa", pts: ["First valid host comes just after the network-id.", "Last valid host comes just before the broadcast-id."] },
];

const maskClasses = [
  { c: "C", from: 24, to: 32, def: 24, color: "#c084fc" },
  { c: "B", from: 16, to: 30, def: 16, color: "#22d3ee" },
  { c: "A", from: 8, to: 30, def: 8, color: "#34d399" },
];

const classfulEx = [
  { cls: "A", ip: "100.10.10.10", p: 8 },
  { cls: "B", ip: "175.180.190.203", p: 16 },
  { cls: "C", ip: "195.224.208.181", p: 24 },
];

const calcExamples = [
  { label: "Class C /25", ip: "192.168.100.0", p: 25 },
  { label: "Host range /27", ip: "192.168.185.149", p: 27 },
  { label: "Class B /18", ip: "172.16.100.200", p: 18 },
  { label: "Class A /12", ip: "10.200.100.54", p: 12 },
  { label: "Which subnet? /21", ip: "172.23.124.100", p: 21 },
  { label: "Broadcast /21", ip: "172.22.56.0", p: 21 },
  { label: "Need 50 hosts", ip: "192.168.5.0", p: 26 },
];

const handSteps = [
  { t: "Write the subnet mask", d: "For /27 the mask is 255.255.255.224. The interesting octet is the last one, because it is the one that is not 255 or 0." },
  { t: "Find the block size", d: "256 − 224 = 32. Subnets start at multiples of 32 in that octet: 0, 32, 64, 96, 128, 160 and so on." },
  { t: "Place your host", d: "For 192.168.185.149, the number 149 falls between 128 and 160." },
  { t: "Read off the answers", d: "Network-id is 192.168.185.128. Broadcast-id is the next network minus 1, so 192.168.185.159. First host is .129 and last host is .158." },
];

const flsmVsVlsm = [
  ["Mask", "One mask for every subnet", "A different mask for each subnet"],
  ["Subnet size", "All equal", "Each sized to its host need"],
  ["IP waste", "High when needs differ", "Low"],
  ["Planning", "Simple", "Needs care: biggest first, align to block size"],
  ["Needs a classless routing protocol", "No", "Yes (RIPv2, OSPF, EIGRP, BGP)"],
];

const magic = [
  [128, 1, 128], [192, 2, 64], [224, 3, 32], [240, 4, 16], [248, 5, 8], [252, 6, 4], [254, 7, 2], [255, 8, 1],
];

const mistakes = [
  "Usable hosts are 2^H − 2, because the network-id and broadcast-id cannot be assigned. The exceptions are /31 (2 hosts on a point-to-point link) and /32 (one host).",
  "The network-id is not always .0. Find it with the block size: 192.168.185.149/27 is in the subnet that starts at .128.",
  "Do not mix up subnets and hosts. Subnets = 2^N (borrowed bits). Hosts = 2^H − 2 (off bits).",
  "Check class B and A mask tables. /17 is 255.255.128.0, not 255.255.255.128.",
  "Broadcast-id is the next network-id minus 1.",
  "When you need 50 hosts, pick the smallest block where 2^H − 2 is at least 50. That is /26 (62 hosts). /27 gives only 30.",
  "In VLSM, give the biggest subnet first and start every subnet on a multiple of its own size.",
  "Summarisation only works cleanly when the networks are contiguous and start on a power-of-two boundary.",
];

const quiz = [
  { q: "How many usable hosts does a /27 give?", options: ["32", "30", "28"], answer: 1, why: "A /27 has 5 host bits. 2^5 − 2 = 30." },
  { q: "What is the block size (increment) of the mask 255.255.255.192?", options: ["32", "64", "128"], answer: 1, why: "256 − 192 = 64." },
  { q: "What is the network-id of 192.168.185.149/27?", options: ["192.168.185.0", "192.168.185.128", "192.168.185.144"], answer: 1, why: "Block size is 32. Multiples are 0, 32, 64, 96, 128, 160. 149 sits above 128, so the subnet starts at .128." },
  { q: "Which CIDR do you need for 50 hosts?", options: ["/27", "/26", "/25"], answer: 1, why: "/26 has 6 host bits, so 2^6 − 2 = 62 usable hosts. /27 gives only 30." },
  { q: "What is the broadcast-id of 172.22.56.0/21?", options: ["172.22.56.255", "172.22.63.255", "172.22.64.255"], answer: 1, why: "A /21 has a block size of 8 in the third octet. 56 + 8 = 64, so the broadcast is 172.22.63.255." },
  { q: "Which method uses a different mask for each subnet?", options: ["FLSM", "VLSM", "Classful"], answer: 1, why: "VLSM, Variable Length Subnet Mask, sizes each subnet to its need." },
  { q: "192.168.0.0/24 to 192.168.3.0/24 can be summarised as:", options: ["192.168.0.0/23", "192.168.0.0/22", "192.168.0.0/16"], answer: 1, why: "Four /24 networks make 1,024 addresses. That is exactly a /22." },
];

const sections = [
  { id: "overview", label: "Overview" },
  { id: "calculator", label: "Calculator" },
  { id: "classful", label: "Classful" },
  { id: "flsm", label: "FLSM" },
  { id: "vlsm", label: "VLSM" },
  { id: "summary", label: "Summarisation" },
  { id: "revise", label: "Revision" },
];

/* ------------------------------------------------------------------ */
/* SMALL COMPONENTS                                                    */
/* ------------------------------------------------------------------ */

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="mb-7 max-w-3xl">
      <div className="mb-3 flex items-center gap-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#10a37f]" />
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#10a37f]">{eyebrow}</span>
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-[#ececf1] md:text-3xl">{title}</h2>
      <p className="mt-3 text-base leading-7 text-[#a1a1aa]">{description}</p>
    </div>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border-2 border-[#2d2d30] bg-[#202123] p-5 md:p-6 ${className}`}>{children}</div>;
}

function Bullets({ items, color }: { items: string[]; color: string }) {
  return (
    <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
      {items.map((it) => (
        <li key={it} className="flex gap-2"><span aria-hidden="true" style={{ color }}>▸</span><span>{it}</span></li>
      ))}
    </ul>
  );
}

function Out({ n, label, value, sub, color }: { n: number; label: string; value: string; sub?: string; color: string }) {
  return (
    <div className="rounded-xl bg-[#121113] p-4">
      <p className="flex items-center gap-2 text-xs font-bold text-[#8e8ea0]">
        <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-zinc-950" style={{ backgroundColor: color }}>{n}</span>
        {label}
      </p>
      <p className="mt-2 break-all font-mono text-sm font-bold text-[#ececf1]">{value}</p>
      {sub && <p className="mt-1 text-xs leading-5 text-[#a1a1aa]">{sub}</p>}
    </div>
  );
}

/* ---------- Subnet calculator ---------- */

function Calculator() {
  const [ipText, setIpText] = useState("192.168.185.149");
  const [prefix, setPrefix] = useState(27);
  const o = parseV4(ipText);
  const r = o ? calcSubnet(o, prefix) : null;

  const netBits = r ? Math.min(prefix, r.def ?? prefix) : prefix;
  const subnetList = (() => {
    if (!r || r.def === null || r.n === null || r.n < 0 || r.n > 6) return null;
    const parentSize = 2 ** (32 - r.def);
    const parent = Math.floor(toNum(o as number[]) / parentSize) * parentSize;
    return Array.from({ length: 2 ** r.n }, (_, i) => {
      const start = parent + i * r.size;
      const end = start + r.size - 1;
      return { i, start, end, hit: start === r.net };
    });
  })();

  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap gap-2">
        {calcExamples.map((ex) => (
          <button
            key={ex.label}
            onClick={() => { setIpText(ex.ip); setPrefix(ex.p); }}
            className="rounded-lg border border-[#3e3f4b] bg-[#121113] px-3 py-1.5 text-xs font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white"
          >
            {ex.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end">
        <label className="flex-1">
          <span className="text-sm font-bold text-[#ececf1]">IPv4 address</span>
          <input
            value={ipText}
            onChange={(e) => setIpText(e.target.value)}
            inputMode="decimal"
            spellCheck={false}
            aria-invalid={!o}
            className="mt-2 w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] px-4 py-3 font-mono text-sm text-[#ececf1] outline-none transition placeholder:text-[#71717a] focus:border-[#10a37f]"
            placeholder="192.168.185.149"
          />
        </label>
        <div className="flex-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-[#ececf1]">CIDR prefix</span>
            <span className="font-mono font-bold text-[#10a37f]">/{prefix}</span>
          </div>
          <input type="range" min={1} max={32} value={prefix} onChange={(e) => setPrefix(Number(e.target.value))} aria-label="CIDR prefix length" className="mt-3 h-2 w-full cursor-pointer accent-[#10a37f]" />
        </div>
      </div>

      {!o || !r ? (
        <p role="alert" className="mt-5 rounded-xl bg-rose-400/10 p-4 text-sm leading-6 text-rose-200">
          That is not a valid IPv4 address. Use four numbers from 0 to 255 separated by dots, for example 192.168.1.10.
        </p>
      ) : (
        <>
          <div className="mt-5 rounded-xl bg-[#121113] p-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {o.map((v, i) => (
                <div key={i}>
                  <p className="mb-1 text-center text-xs font-bold text-[#a1a1aa]">Octet {i + 1} · <span className="font-mono text-[#ececf1]">{v}</span></p>
                  <div className="flex justify-center gap-0.5">
                    {v.toString(2).padStart(8, "0").split("").map((b, j) => {
                      const idx = i * 8 + j;
                      const kind = idx < netBits ? "net" : idx < prefix ? "sub" : "host";
                      const bg = kind === "net" ? "#10a37f33" : kind === "sub" ? "#c084fc33" : "#fbbf2426";
                      const fg = kind === "net" ? "#34d399" : kind === "sub" ? "#c084fc" : "#fbbf24";
                      return <span key={j} className="flex h-8 w-6 items-center justify-center rounded font-mono text-xs font-bold" style={{ backgroundColor: bg, color: fg }}>{b}</span>;
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#a1a1aa]">
              <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#10a37f]/60" />Class network bits ({netBits})</span>
              <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#c084fc]/60" />New subnet bits, N ({prefix - netBits})</span>
              <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#fbbf24]/50" />Host bits, H ({r.hostBits})</span>
            </div>
          </div>

          <div aria-live="polite" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Out n={1} label="Subnet mask" value={`${r.mask.join(".")} (/${prefix})`} color="#22d3ee" />
            <Out
              n={2}
              label="Network (subnets)"
              value={r.def === null ? "Not applicable" : r.n !== null && r.n >= 0 ? `2^${r.n} = ${fmt(2 ** r.n)}` : "Summary route (supernet)"}
              sub={r.def === null ? "Class D and E are not subnetted." : r.n !== null && r.n >= 0 ? "N = new bits borrowed from the host part." : "The mask is shorter than the class default."}
              color="#34d399"
            />
            <Out
              n={3}
              label="Host (usable)"
              value={prefix >= 31 ? fmt(r.usable) : `2^${r.hostBits} − 2 = ${fmt(r.usable)}`}
              sub={prefix === 31 ? "/31 is for point-to-point links. No network or broadcast address." : prefix === 32 ? "/32 is a single host." : "H = number of off (host) bits."}
              color="#fbbf24"
            />
            <Out
              n={4}
              label="Block size"
              value={`${fmt(r.size)} addresses`}
              sub={r.increment !== null && r.interesting !== null ? `Octet ${r.interesting + 1} steps by 256 − ${r.mask[r.interesting]} = ${r.increment}.` : "The mask ends on an octet boundary."}
              color="#c084fc"
            />
            <Out n={5} label="Network-id" value={`${toDotted(r.net)}/${prefix}`} color="#10a37f" />
            <Out n={6} label="First valid host" value={toDotted(r.first)} color="#60a5fa" />
            <Out n={7} label="Last valid host" value={toDotted(r.last)} color="#f0abfc" />
            <Out n={8} label="Broadcast-id" value={toDotted(r.bcast)} color="#fb7185" />
          </div>

          <div className="mt-4 rounded-xl bg-[#121113] p-4">
            <p className="text-sm font-bold text-[#ececf1]">Subnets in this {r.def === 8 ? "Class A" : r.def === 16 ? "Class B" : r.def === 24 ? "Class C" : ""} network</p>
            {subnetList ? (
              <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-[#2d2d30]">
                <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-[#202123] uppercase tracking-wider text-[#8e8ea0]">
                    <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Network-id</th><th className="px-3 py-2">Valid hosts</th><th className="px-3 py-2">Broadcast-id</th></tr>
                  </thead>
                  <tbody className="font-mono text-[#c5c5d2]">
                    {subnetList.map((s) => (
                      <tr key={s.i} className={`border-t border-[#2d2d30] ${s.hit ? "bg-[#10a37f]/15 text-emerald-200" : ""}`}>
                        <td className="px-3 py-2">{s.i + 1}{s.hit ? " ←" : ""}</td>
                        <td className="px-3 py-2">{toDotted(s.start)}</td>
                        <td className="px-3 py-2">{prefix >= 31 ? `${toDotted(s.start)} – ${toDotted(s.end)}` : `${toDotted(s.start + 1)} – ${toDotted(s.end - 1)}`}</td>
                        <td className="px-3 py-2">{toDotted(s.end)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-sm leading-6 text-[#a1a1aa]">
                {r.def === null
                  ? "Class D and E addresses are not split into subnets."
                  : r.n !== null && r.n < 0
                    ? "This mask is shorter than the class default, so it summarises several networks instead of splitting one."
                    : "There are too many subnets to list. Use the network-id above to find yours."}
              </p>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------- VLSM planner ---------- */

type Req = { id: number; name: string; hosts: number };

function VlsmPlanner() {
  const [baseText, setBaseText] = useState("192.168.1.0");
  const [basePrefix, setBasePrefix] = useState(24);
  const [reqs, setReqs] = useState<Req[]>([
    { id: 1, name: "Sales", hosts: 50 },
    { id: 2, name: "IT", hosts: 25 },
    { id: 3, name: "HR", hosts: 10 },
    { id: 4, name: "Router link", hosts: 2 },
  ]);
  const [nextId, setNextId] = useState(5);

  const o = parseV4(baseText);
  const baseSize = 2 ** (32 - basePrefix);
  const baseStart = o ? Math.floor(toNum(o) / baseSize) * baseSize : 0;
  const baseEnd = baseStart + baseSize - 1;

  let cur = baseStart;
  const plan = o
    ? [...reqs]
        .filter((q) => q.hosts >= 1)
        .sort((a, b) => b.hosts - a.hosts)
        .map((q) => {
          let h = 2;
          while (2 ** h - 2 < q.hosts) h++;
          const sz = 2 ** h;
          cur = Math.ceil(cur / sz) * sz;
          const start = cur;
          const end = start + sz - 1;
          cur = end + 1;
          return { ...q, h, sz, start, end, fits: end <= baseEnd };
        })
    : [];
  const used = plan.filter((p) => p.fits).reduce((s, p) => s + p.sz, 0);
  const misses = plan.filter((p) => !p.fits).length;

  const update = (id: number, patch: Partial<Req>) => setReqs((rs) => rs.map((q) => (q.id === id ? { ...q, ...patch } : q)));

  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <label className="flex-1">
          <span className="text-sm font-bold text-[#ececf1]">Network to divide</span>
          <input value={baseText} onChange={(e) => setBaseText(e.target.value)} spellCheck={false} aria-invalid={!o} className="mt-2 w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] px-4 py-3 font-mono text-sm text-[#ececf1] outline-none transition focus:border-[#10a37f]" placeholder="192.168.1.0" />
        </label>
        <div className="flex-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-[#ececf1]">Prefix</span>
            <span className="font-mono font-bold text-[#10a37f]">/{basePrefix} · {fmt(baseSize)} addresses</span>
          </div>
          <input type="range" min={16} max={29} value={basePrefix} onChange={(e) => setBasePrefix(Number(e.target.value))} aria-label="Prefix of the network to divide" className="mt-3 h-2 w-full cursor-pointer accent-[#10a37f]" />
        </div>
      </div>

      <div className="mt-5 space-y-2">
        <p className="text-sm font-bold text-[#ececf1]">Hosts needed per department</p>
        {reqs.map((q) => (
          <div key={q.id} className="flex flex-wrap items-center gap-2">
            <input value={q.name} onChange={(e) => update(q.id, { name: e.target.value })} aria-label="Department name" className="w-40 rounded-lg border-2 border-[#2d2d30] bg-[#121113] px-3 py-2 text-sm outline-none focus:border-[#10a37f]" />
            <input
              type="number" min={1} max={65534} value={q.hosts}
              onChange={(e) => update(q.id, { hosts: Math.min(65534, Math.max(1, parseInt(e.target.value, 10) || 1)) })}
              aria-label={`Hosts needed for ${q.name}`}
              className="w-28 rounded-lg border-2 border-[#2d2d30] bg-[#121113] px-3 py-2 font-mono text-sm outline-none focus:border-[#10a37f]"
            />
            <button onClick={() => setReqs((rs) => rs.filter((x) => x.id !== q.id))} disabled={reqs.length <= 1} aria-label={`Remove ${q.name}`} className="rounded-lg border-2 border-[#2d2d30] px-3 py-2 text-sm font-semibold text-[#c5c5d2] transition enabled:hover:border-rose-400 disabled:opacity-30">Remove</button>
          </div>
        ))}
        <button
          onClick={() => { setReqs((rs) => [...rs, { id: nextId, name: `Dept ${nextId}`, hosts: 10 }]); setNextId(nextId + 1); }}
          disabled={reqs.length >= 8}
          className="rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold text-[#c5c5d2] transition enabled:hover:border-[#10a37f] disabled:opacity-30"
        >
          + Add department
        </button>
      </div>

      {!o ? (
        <p role="alert" className="mt-5 rounded-xl bg-rose-400/10 p-4 text-sm leading-6 text-rose-200">Enter a valid IPv4 network address, for example 192.168.1.0.</p>
      ) : (
        <div aria-live="polite" className="mt-5">
          <div className="overflow-x-auto rounded-xl border border-[#2d2d30]">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                <tr><th className="px-3 py-3">Department</th><th className="px-3 py-3">Need</th><th className="px-3 py-3">CIDR</th><th className="px-3 py-3">Mask</th><th className="px-3 py-3">Network-id</th><th className="px-3 py-3">Valid hosts</th><th className="px-3 py-3">Broadcast</th><th className="px-3 py-3">Spare</th></tr>
              </thead>
              <tbody className="text-[#c5c5d2]">
                {plan.map((p) =>
                  p.fits ? (
                    <tr key={p.id} className="border-t border-[#2d2d30]">
                      <td className="px-3 py-3 font-semibold text-[#ececf1]">{p.name}</td>
                      <td className="px-3 py-3">{fmt(p.hosts)}</td>
                      <td className="px-3 py-3 font-mono font-bold text-[#10a37f]">/{32 - p.h}</td>
                      <td className="px-3 py-3 font-mono text-xs">{maskOctets(32 - p.h).join(".")}</td>
                      <td className="px-3 py-3 font-mono text-xs">{toDotted(p.start)}</td>
                      <td className="px-3 py-3 font-mono text-xs">{toDotted(p.start + 1)} – {toDotted(p.end - 1)}</td>
                      <td className="px-3 py-3 font-mono text-xs">{toDotted(p.end)}</td>
                      <td className="px-3 py-3">{fmt(p.sz - 2 - p.hosts)}</td>
                    </tr>
                  ) : (
                    <tr key={p.id} className="border-t border-[#2d2d30] bg-rose-400/5">
                      <td className="px-3 py-3 font-semibold text-[#ececf1]">{p.name}</td>
                      <td className="px-3 py-3">{fmt(p.hosts)}</td>
                      <td colSpan={6} className="px-3 py-3 text-rose-200">Does not fit. Use a larger network or fewer hosts.</td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Addresses allocated</p><p className="mt-1 font-mono text-sm font-bold">{fmt(used)} of {fmt(baseSize)}</p></div>
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Still free</p><p className="mt-1 font-mono text-sm font-bold">{fmt(baseSize - used)}</p></div>
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Result</p><p className={`mt-1 text-sm font-bold ${misses ? "text-rose-300" : "text-emerald-300"}`}>{misses ? `${misses} subnet(s) do not fit` : "Everything fits"}</p></div>
          </div>
          <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">The planner gives the biggest need first and starts each subnet on a multiple of its own size, so subnets never overlap.</p>
        </div>
      )}
    </Card>
  );
}

/* ---------- Summarisation tool ---------- */

function SummaryTool() {
  const [text, setText] = useState("192.168.0.0/24\n192.168.1.0/24\n192.168.2.0/24\n192.168.3.0/24");
  const examples = [
    { label: "4 × /24 (clean)", v: "192.168.0.0/24\n192.168.1.0/24\n192.168.2.0/24\n192.168.3.0/24" },
    { label: "2 × /25 (clean)", v: "192.168.10.0/25\n192.168.10.128/25" },
    { label: "Gap in the middle", v: "192.168.0.0/24\n192.168.2.0/24" },
  ];

  const lines = text.split(/[\n,]+/).map((l) => l.trim()).filter(Boolean);
  const items: { start: number; end: number; size: number }[] = [];
  const bad: string[] = [];
  for (const l of lines) {
    const m = /^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(l);
    const ip = m ? parseV4(m[1]) : null;
    const p = m ? Number(m[2]) : -1;
    if (!ip || p < 1 || p > 32) {
      bad.push(l);
      continue;
    }
    const size = 2 ** (32 - p);
    const start = Math.floor(toNum(ip) / size) * size;
    items.push({ start, end: start + size - 1, size });
  }

  let result: { base: number; prefix: number; covered: number; total: number } | null = null;
  if (items.length > 0 && bad.length === 0) {
    const minStart = Math.min(...items.map((i) => i.start));
    const maxEnd = Math.max(...items.map((i) => i.end));
    let k = 0;
    let base = minStart;
    for (k = 0; k <= 32; k++) {
      const sz = 2 ** k;
      base = Math.floor(minStart / sz) * sz;
      if (base + sz - 1 >= maxEnd) break;
    }
    const sorted = [...items].sort((a, b) => a.start - b.start);
    let covered = 0;
    let curEnd = -1;
    for (const it of sorted) {
      const s = Math.max(it.start, curEnd + 1);
      if (it.end >= s) covered += it.end - s + 1;
      curEnd = Math.max(curEnd, it.end);
    }
    result = { base, prefix: 32 - k, covered, total: 2 ** k };
  }
  const extra = result ? result.total - result.covered : 0;

  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap gap-2">
        {examples.map((e) => (
          <button key={e.label} onClick={() => setText(e.v)} className="rounded-lg border border-[#3e3f4b] bg-[#121113] px-3 py-1.5 text-xs font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white">{e.label}</button>
        ))}
      </div>
      <label className="mt-4 block">
        <span className="text-sm font-bold text-[#ececf1]">Networks to summarise (one per line, like 192.168.0.0/24)</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} spellCheck={false} className="mt-2 w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] px-4 py-3 font-mono text-sm text-[#ececf1] outline-none transition focus:border-[#10a37f]" />
      </label>

      <div aria-live="polite" className="mt-4">
        {bad.length > 0 ? (
          <p role="alert" className="rounded-xl bg-rose-400/10 p-4 text-sm leading-6 text-rose-200">Cannot read: {bad.join(", ")}. Use the form 192.168.0.0/24.</p>
        ) : result ? (
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
            <div className="rounded-xl bg-[#121113] p-4">
              <p className="text-xs font-bold text-[#8e8ea0]">Routing table before → after</p>
              <p className="mt-2 text-2xl font-black text-[#10a37f]">{items.length} {items.length === 1 ? "route" : "routes"} → 1 route</p>
              <p className="mt-2 font-mono text-sm font-bold text-[#ececf1]">{toDotted(result.base)}/{result.prefix}</p>
              <p className="mt-1 text-xs text-[#a1a1aa]">{result.prefix} common network bits</p>
            </div>
            <div className={`rounded-xl p-4 ${extra === 0 ? "bg-[#10a37f]/10" : "bg-amber-300/10"}`}>
              <p className={`text-sm font-bold ${extra === 0 ? "text-emerald-200" : "text-amber-200"}`}>{extra === 0 ? "A clean summary" : "Not a clean summary"}</p>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">
                {extra === 0
                  ? "The summary covers exactly the networks you listed and nothing else."
                  : `The summary also covers ${fmt(extra)} addresses that are not in your list. Routers would send traffic for those addresses this way, so summarise only when that is acceptable.`}
              </p>
            </div>
          </div>
        ) : (
          <p className="rounded-xl bg-[#121113] p-4 text-sm text-[#a1a1aa]">Add at least one network to see the summary.</p>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* PAGE                                                                */
/* ------------------------------------------------------------------ */

// Set to false to make the topic nav scroll away with the page instead of sticking.
const STICKY_NAV = true;

export default function SubnettingPage() {
  const [activeSection, setActiveSection] = useState("overview");
  const [maskClass, setMaskClass] = useState("C");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const navRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const mc = maskClasses.find((m) => m.c === maskClass) ?? maskClasses[0];
  const maskRows = Array.from({ length: mc.to - mc.from + 1 }, (_, i) => {
    const p = mc.from + i;
    const m = maskOctets(p);
    const hostBits = 32 - p;
    const inc = p % 8 === 0 ? null : 256 - m[Math.floor(p / 8)];
    const usable = p === 32 ? "1 (single host)" : p === 31 ? "2 (point-to-point)" : fmt(2 ** hostBits - 2);
    return { p, mask: m.join("."), subnets: fmt(2 ** (p - mc.def)), usable, inc };
  });

  const score = Object.entries(answers).filter(([qi, a]) => quiz[Number(qi)].answer === a).length;
  const answered = Object.keys(answers).length;

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveSection(e.target.id)),
      { rootMargin: "-30% 0px -60% 0px" }
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // Keep the sticky nav flush with the top of the scroll area (cancels any padding gap).
  useEffect(() => {
    if (!STICKY_NAV) return;
    const nav = navRef.current;
    const sentinel = sentinelRef.current;
    if (!nav || !sentinel) return;
    let sp: HTMLElement | null = nav.parentElement;
    while (sp && !/(auto|scroll)/.test(getComputedStyle(sp).overflowY)) sp = sp.parentElement;
    if (!sp) return;
    const scroller = sp;
    let raf = 0;
    const fix = () => {
      raf = 0;
      const spTop = scroller.getBoundingClientRect().top;
      const top = parseFloat(nav.style.top) || 0;
      const stuck = sentinel.getBoundingClientRect().top - spTop < top - 0.5;
      if (!stuck) return;
      const gap = nav.getBoundingClientRect().top - spTop;
      if (Math.abs(gap) > 0.5) nav.style.top = `${top - gap}px`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(fix);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const goToSection = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="text-[#ececf1] selection:bg-[#10a37f]/30">
      <div className="mx-auto max-w-6xl pb-16">
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-sm text-[#8e8ea0]">
          <Link href="/networking" className="transition hover:text-[#10a37f]">Networking</Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#c5c5d2]">Subnetting</span>
        </nav>

        {/* HERO */}
        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Module 04</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">Address sizing</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">Subnetting and Supernetting</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              Split one large network into right-sized smaller ones. Learn the eight answers every subnet needs, then practise with a live calculator and a VLSM planner.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => goToSection("calculator")} className="rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Try the calculator <span aria-hidden="true">→</span></button>
              <button onClick={() => goToSection("revise")} className="rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#ececf1] transition hover:border-[#10a37f]">Jump to revision notes</button>
            </div>
          </div>
        </header>

        {/* STICKY NAV */}
        <div ref={sentinelRef} className="mt-7 h-0" aria-hidden="true" />
        <div ref={navRef} className={`${STICKY_NAV ? "sticky top-0 z-30" : ""} -mx-8 border-b border-[#2d2d30] bg-[#171717] px-8 py-3`}>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => goToSection(s.id)}
                aria-current={activeSection === s.id ? "true" : undefined}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${activeSection === s.id ? "bg-[#4ade80] text-zinc-950" : "border-2 border-[#2d2d30] bg-[#171717] text-[#c5c5d2] hover:border-[#10a37f] hover:text-white"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* 01 OVERVIEW */}
        <section id="overview" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="01 · Core idea" title="What is subnetting?" description="Subnetting divides a large network into multiple small networks. It reduces the size of each network and reduces the waste of IP addresses." />
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">Why we do it</h3>
              <Bullets color="#10a37f" items={["Smaller networks mean smaller broadcast domains.", "Each team or server gets its own boundary.", "No waste: a 10-host department does not need 254 addresses."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-cyan-300">Two methods</h3>
              <Bullets color="#22d3ee" items={["Classful: uses the class default mask (A /8, B /16, C /24).", "Classless: uses any prefix length. It has two types, FLSM and VLSM."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-purple-300">The three formulas</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-mono font-bold text-[#ececf1]">Network = 2^N</span><br />N = new bits borrowed</li>
                <li><span className="font-mono font-bold text-[#ececf1]">Host = 2^H − 2</span><br />H = number of off bits</li>
                <li><span className="font-mono font-bold text-[#ececf1]">Block size = 256 − mask octet</span><br />in the interesting octet</li>
              </ul>
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">The eight things we find</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {eightThings.map((e) => (
              <div key={e.n} className="rounded-xl border border-[#2d2d30] bg-[#202123] p-4">
                <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-zinc-950" style={{ backgroundColor: e.c }}>{e.n}</span>
                <p className="mt-3 font-bold" style={{ color: e.c }}>{e.t}</p>
                <p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{e.d}</p>
              </div>
            ))}
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Terms to know</h3>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {terms.map((t) => (
              <Card key={t.t}>
                <h4 className="font-bold" style={{ color: t.c }}>{t.t}</h4>
                <Bullets color={t.c} items={t.pts} />
              </Card>
            ))}
          </div>
        </section>

        {/* 02 CALCULATOR */}
        <section id="calculator" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="02 · Hands on" title="Subnet calculator" description="Enter an address and a prefix. You get all eight answers, the bit colours, and the full list of subnets. Pick an example to start." />
          <Calculator />
          <Card className="mt-4">
            <h3 className="text-xl font-bold">Doing it by hand</h3>
            <p className="mt-2 text-sm text-[#a1a1aa]">Worked example: which subnet is 192.168.185.149/27 in?</p>
            <ol className="mt-4 grid gap-3 md:grid-cols-2">
              {handSteps.map((s, i) => (
                <li key={s.t} className="flex gap-3 rounded-xl bg-[#121113] p-4">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10a37f] text-xs font-black text-zinc-950">{i + 1}</span>
                  <div>
                    <p className="text-sm font-bold">{s.t}</p>
                    <p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </section>

        {/* 03 CLASSFUL */}
        <section id="classful" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="03 · Method one" title="Classful subnetting" description="With classful subnetting the mask is the class default: Class A 255.0.0.0 (/8), Class B 255.255.0.0 (/16), and Class C 255.255.255.0 (/24)." />
          <Card>
            <div className="overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                  <tr><th className="px-3 py-3">Class</th><th className="px-3 py-3">Address</th><th className="px-3 py-3">Subnet mask</th><th className="px-3 py-3">Total hosts = 2^H − 2</th><th className="px-3 py-3">Network-id</th><th className="px-3 py-3">First host</th><th className="px-3 py-3">Last host</th><th className="px-3 py-3">Broadcast-id</th></tr>
                </thead>
                <tbody className="text-[#c5c5d2]">
                  {classfulEx.map((e) => {
                    const r = calcSubnet(v4(e.ip), e.p);
                    return (
                      <tr key={e.cls} className="border-t border-[#2d2d30]">
                        <td className="px-3 py-3 font-bold text-[#10a37f]">{e.cls}</td>
                        <td className="px-3 py-3 font-mono text-xs">{e.ip}/{e.p}</td>
                        <td className="px-3 py-3 font-mono text-xs">{r.mask.join(".")}</td>
                        <td className="px-3 py-3 font-mono text-xs">2^{r.hostBits} − 2 = {fmt(r.usable)}</td>
                        <td className="px-3 py-3 font-mono text-xs">{toDotted(r.net)}</td>
                        <td className="px-3 py-3 font-mono text-xs">{toDotted(r.first)}</td>
                        <td className="px-3 py-3 font-mono text-xs">{toDotted(r.last)}</td>
                        <td className="px-3 py-3 font-mono text-xs">{toDotted(r.bcast)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#a1a1aa]">In classful subnetting there is nothing to borrow, so the network-id is simply the network part with the host part set to 0.</p>
          </Card>
        </section>

        {/* 04 FLSM */}
        <section id="flsm" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="04 · Method two, part one" title="FLSM: Fixed Length Subnet Mask" description="Classless subnetting uses any prefix. With FLSM every subnet gets the same mask, so the network is cut into equal slices." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">How to do FLSM</h3>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-bold text-[#ececf1]">1.</span> Read the prefix. Find the new subnet mask.</li>
                <li><span className="font-bold text-[#ececf1]">2.</span> Count N (new bits) and H (off bits).</li>
                <li><span className="font-bold text-[#ececf1]">3.</span> Network = 2^N. Host = 2^H − 2.</li>
                <li><span className="font-bold text-[#ececf1]">4.</span> Block size = 256 − the mask octet.</li>
                <li><span className="font-bold text-[#ececf1]">5.</span> List the subnets in steps of the block size.</li>
              </ol>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-amber-200">Example: 192.168.5.0/29</h3>
              <ul className="mt-3 space-y-1.5 font-mono text-sm leading-6 text-[#c5c5d2]">
                <li>Mask = 255.255.255.248</li>
                <li>Network = 2^5 = 32 subnets</li>
                <li>Host = 2^3 − 2 = 6 per subnet</li>
                <li>Block size = 256 − 248 = 8</li>
              </ul>
              <p className="mt-3 text-sm text-[#a1a1aa]">Try it in the calculator above with 192.168.5.0 and /29.</p>
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Mask reference table</h3>
          <Card>
            <div className="flex flex-wrap gap-2">
              {maskClasses.map((m) => (
                <button
                  key={m.c}
                  onClick={() => setMaskClass(m.c)}
                  aria-pressed={maskClass === m.c}
                  className="rounded-xl border-2 px-5 py-2 text-sm font-bold transition"
                  style={{ borderColor: maskClass === m.c ? m.color : "#3e3f4b", backgroundColor: maskClass === m.c ? `${m.color}22` : "transparent", color: maskClass === m.c ? m.color : "#c5c5d2" }}
                >
                  Class {m.c} (/{m.from} to /{m.to})
                </button>
              ))}
            </div>
            <div className="mt-4 max-h-96 overflow-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead className="sticky top-0 bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                  <tr><th className="px-3 py-3">CIDR</th><th className="px-3 py-3">Subnet mask</th><th className="px-3 py-3">Subnets (2^N)</th><th className="px-3 py-3">Usable hosts</th><th className="px-3 py-3">Block size</th></tr>
                </thead>
                <tbody className="text-[#c5c5d2]">
                  {maskRows.map((r) => (
                    <tr key={r.p} className="border-t border-[#2d2d30]">
                      <td className="px-3 py-2.5 font-mono font-bold" style={{ color: mc.color }}>/{r.p}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{r.mask}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{r.subnets}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{r.usable}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{r.inc ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">Block size is the step in the interesting octet. It is blank when the mask ends on an octet boundary. /31 and /32 are special cases.</p>
          </Card>

          <h3 className="mb-3 mt-8 text-xl font-bold">Magic numbers</h3>
          <Card>
            <div className="overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-3 py-3">Mask octet</th><th className="px-3 py-3">On bits</th><th className="px-3 py-3">Block size (256 − octet)</th></tr></thead>
                <tbody className="font-mono text-[#c5c5d2]">
                  {magic.map((m) => (
                    <tr key={m[0]} className="border-t border-[#2d2d30]"><td className="px-3 py-2.5 font-bold text-[#10a37f]">{m[0]}</td><td className="px-3 py-2.5">{m[1]}</td><td className="px-3 py-2.5">{m[2]}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-[#a1a1aa]">Learn these eight pairs and you can find any block size in seconds.</p>
          </Card>
        </section>

        {/* 05 VLSM */}
        <section id="vlsm" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="05 · Method two, part two" title="VLSM: Variable Length Subnet Mask" description="VLSM gives each subnet the mask that fits its need. It reduces the waste of IP addresses." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">Find the CIDR for a host need</h3>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-bold text-[#ececf1]">1.</span> Find the smallest H where 2^H − 2 is at least your need.</li>
                <li><span className="font-bold text-[#ececf1]">2.</span> CIDR = 32 − H.</li>
                <li><span className="font-bold text-[#ececf1]">3.</span> Work out the mask, network-id, range, and broadcast.</li>
              </ol>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-amber-200">Examples</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-mono font-bold text-[#ececf1]">30 hosts:</span> 2^5 − 2 = 30, so CIDR = 32 − 5 = <span className="font-bold text-[#10a37f]">/27</span></li>
                <li><span className="font-mono font-bold text-[#ececf1]">50 hosts:</span> 2^6 − 2 = 62, so CIDR = 32 − 6 = <span className="font-bold text-[#10a37f]">/26</span></li>
                <li><span className="font-mono font-bold text-[#ececf1]">120 hosts:</span> 2^7 − 2 = 126, so CIDR = 32 − 7 = <span className="font-bold text-[#10a37f]">/25</span></li>
              </ul>
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">VLSM planner</h3>
          <VlsmPlanner />

          <h3 className="mb-3 mt-8 text-xl font-bold">FLSM vs VLSM</h3>
          <Card>
            <div className="overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-3">Feature</th><th className="px-4 py-3 text-cyan-300">FLSM</th><th className="px-4 py-3 text-emerald-300">VLSM</th></tr></thead>
                <tbody className="text-[#c5c5d2]">
                  {flsmVsVlsm.map((r) => (
                    <tr key={r[0]} className="border-t border-[#2d2d30]"><td className="px-4 py-3 font-semibold text-[#ececf1]">{r[0]}</td><td className="px-4 py-3">{r[1]}</td><td className="px-4 py-3">{r[2]}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        {/* 06 SUMMARISATION */}
        <section id="summary" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="06 · The reverse" title="Summarisation (supernetting)" description="Summarisation combines many small networks into a single larger one. It reduces the size of the routing table in a router." />
          <div className="mb-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">How it works</h3>
              <Bullets color="#10a37f" items={["Find the network bits that all the networks share.", "The shared bits become the new, shorter prefix.", "Four /24 networks (192.168.0.0 to 192.168.3.0) become one 192.168.0.0/22."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-amber-200">When it is clean</h3>
              <Bullets color="#fbbf24" items={["The networks must be contiguous, with no gaps.", "The total must be a power of two.", "The first network must start on a boundary of that total size."]} />
            </Card>
          </div>
          <SummaryTool />
        </section>

        {/* 07 REVISION */}
        <section id="revise" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="07 · Revise" title="Cheat sheet and quick quiz" description="Read this before an exam or an interview. Then test yourself." />
          <div className="overflow-x-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123]">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-4">Topic</th><th className="px-4 py-4">Remember</th></tr></thead>
              <tbody>
                {[
                  ["Subnets", "Network = 2^N, where N is the number of new bits borrowed"],
                  ["Hosts", "Host = 2^H − 2, where H is the number of off bits"],
                  ["Block size", "256 − mask octet, in the interesting octet"],
                  ["Network-id", "The first address in the block"],
                  ["Broadcast-id", "Next network-id minus 1, the last address in the block"],
                  ["Valid hosts", "Network-id + 1 up to broadcast-id − 1"],
                  ["Classful", "A /8 · B /16 · C /24"],
                  ["Classless", "FLSM: one mask for all · VLSM: a mask per subnet, biggest first"],
                  ["Summarisation", "Merge contiguous networks into one shorter prefix"],
                ].map((r) => (
                  <tr key={r[0]} className="border-t border-[#2d2d30]"><td className="px-4 py-3 font-bold text-[#10a37f]">{r[0]}</td><td className="px-4 py-3 text-[#c5c5d2]">{r[1]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <Card className="mt-5 border-amber-300/20 bg-amber-300/5">
            <h3 className="font-bold text-amber-200">Common mistakes</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#c5c5d2]">
              {mistakes.map((m) => <li key={m}>{m}</li>)}
            </ul>
          </Card>

          <Card className="mt-5 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-bold">Quick knowledge check</h3>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-[#10a37f]">Score {score} / {quiz.length}</span>
                {answered > 0 && (
                  <button onClick={() => setAnswers({})} className="rounded-lg border-2 border-[#2d2d30] px-3 py-1.5 text-sm font-semibold transition hover:border-[#10a37f]">Retry quiz</button>
                )}
              </div>
            </div>
            <div className="mt-5 space-y-6">
              {quiz.map((item, qi) => {
                const picked = answers[qi];
                return (
                  <div key={qi}>
                    <p className="text-sm font-semibold leading-6 text-[#ececf1]">{qi + 1}. {item.q}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.options.map((opt, oi) => {
                        const isPicked = picked === oi;
                        const isRight = oi === item.answer;
                        return (
                          <button
                            key={opt}
                            onClick={() => setAnswers({ ...answers, [qi]: oi })}
                            className={`rounded-xl border-2 px-4 py-2.5 font-mono text-sm font-semibold transition ${isPicked ? (isRight ? "border-[#10a37f] bg-[#10a37f]/10 text-emerald-200" : "border-rose-400 bg-rose-400/10 text-rose-200") : "border-[#2d2d30] hover:border-[#10a37f]"}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {picked !== undefined && (
                      <p className={`mt-3 rounded-xl p-3 text-sm leading-6 ${picked === item.answer ? "bg-[#10a37f]/10 text-emerald-200" : "bg-rose-400/10 text-rose-200"}`}>
                        {picked === item.answer ? "Correct. " : "Not quite. "}{item.why}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </section>

        <footer className="mt-8 flex flex-col gap-4 border-t border-[#2d2d30] pt-8 md:flex-row md:items-center md:justify-between">
          <Link href="/networking/ip-addressing" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white"><span aria-hidden="true">←</span> Back to IP addresses</Link>
          <div className="text-center md:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-[#8e8ea0]">Up next</p>
            <p className="mt-1 text-sm text-[#c5c5d2]">Module 05: Host discovery with ARP and ICMP</p>
          </div>
          <Link href="/networking/discovery" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-6 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Next module <span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </div>
  );
}
