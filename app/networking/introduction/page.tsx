"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

type NetType = {
  id: string;
  badge: string;
  title: string;
  range: string;
  scope: string;
  color: string;
  desc: string;
  examples: string;
  medium: string;
  owner: string;
  revise: string;
};

const netTypes: NetType[] = [
  { id: "PAN", badge: "PAN", title: "Personal Area Network", range: "Up to 10 m", scope: "Around one person", color: "#34d399", desc: "A tiny network around one person, built for short-range wireless links without cords.", examples: "Bluetooth headphones, mobile hotspot, wireless mouse, AirDrop.", medium: "Bluetooth, NFC, USB", owner: "One person", revise: "PAN = my own devices." },
  { id: "LAN", badge: "LAN", title: "Local Area Network", range: "Up to 1 km", scope: "One building or lab", color: "#22d3ee", desc: "A privately owned network in one home, lab, or office floor. Fast, low delay, and little outside interference.", examples: "College lab switch, home Wi-Fi router, office printer setup.", medium: "Ethernet, Wi-Fi", owner: "Private (you or your company)", revise: "LAN = one building." },
  { id: "CAN", badge: "CAN", title: "Campus Area Network", range: "Up to 5 km", scope: "College or company campus", color: "#c084fc", desc: "Joins several LANs in different buildings that belong to the same college, company, or base.", examples: "Library, hostels, and CS lab linked to one campus server.", medium: "Fiber between buildings", owner: "Private (one organisation)", revise: "CAN = many LANs, one owner." },
  { id: "MAN", badge: "MAN", title: "Metropolitan Area Network", range: "Up to 50 km", scope: "One city", color: "#fbbf24", desc: "Covers a whole city and links branches and data centers over high-speed fiber.", examples: "Delhi Metro (DMRC) signaling and ticketing, citywide cable TV.", medium: "Metro fiber rings", owner: "City body or ISP", revise: "MAN = a city." },
  { id: "WAN", badge: "WAN", title: "Wide Area Network", range: "Worldwide", scope: "Countries and continents", color: "#fb7185", desc: "Crosses states, countries, and oceans using undersea fiber, leased lines, and satellites.", examples: "The Internet, international SWIFT bank transfers.", medium: "Undersea fiber, leased lines, satellite", owner: "Many owners (ISPs)", revise: "WAN = the big picture, the Internet." },
  { id: "SAN", badge: "SAN", title: "Storage Area Network", range: "Inside a data center", scope: "Block-level storage", color: "#60a5fa", desc: "A separate high-speed network that links servers to storage arrays so backups never slow the normal LAN.", examples: "Enterprise database storage, virtualization disk banks.", medium: "Fibre Channel, iSCSI", owner: "Private (data center)", revise: "SAN = network for storage." },
  { id: "VPN", badge: "VPN", title: "Virtual Private Network", range: "Over the Internet", scope: "Encrypted logical tunnel", color: "#4ade80", desc: "Builds an encrypted tunnel across the untrusted Internet using IPsec or WireGuard, so data cannot be read on the way.", examples: "Remote staff reaching the company intranet from home or a cafe.", medium: "Internet + encryption", owner: "Private logical network on public links", revise: "VPN = private tunnel on a public road." },
];

const continuum = [
  { id: "PAN", x: 70, r: 22, name: "Personal", range: "≤ 10 m" },
  { id: "LAN", x: 235, r: 27, name: "Local", range: "≤ 1 km" },
  { id: "CAN", x: 400, r: 32, name: "Campus", range: "≤ 5 km" },
  { id: "MAN", x: 565, r: 37, name: "Metropolitan", range: "≤ 50 km" },
  { id: "WAN", x: 705, r: 42, name: "Wide", range: "Worldwide" },
];

const advantages = [
  { icon: "⚡", title: "Speed", desc: "Data travels over fiber and Wi-Fi in milliseconds." },
  { icon: "🛡️", title: "Security", desc: "Central logins, firewalls, and permissions protect data." },
  { icon: "🔄", title: "Reliability", desc: "If one link fails, routing can use a backup path." },
  { icon: "🟢", title: "Availability", desc: "Servers and services stay up so files are always reachable." },
  { icon: "💰", title: "Cost saving", desc: "Share printers, storage, and internet instead of buying many." },
  { icon: "🛋️", title: "Flexibility", desc: "Work remotely and manage devices from anywhere." },
];

const terms = [
  { t: "Node / Host", d: "Any device on a network. A host is a node that runs applications." },
  { t: "Bandwidth", d: "The maximum amount of data a link can carry per second, like the width of a road." },
  { t: "Latency", d: "The delay for data to travel from sender to receiver, measured in ms." },
  { t: "Throughput", d: "The data actually delivered per second. It is always at or below bandwidth." },
  { t: "Protocol", d: "A set of rules both sides follow so they understand each other." },
  { t: "Medium", d: "What carries the signal: copper cable, fiber, or radio waves." },
];

const devices = [
  { name: "PC / End host", layer: "L7 → L1", reads: "Creates and reads the data", color: "#34d399", desc: "Runs the apps (browser, SSH) that make the original message and receive the reply." },
  { name: "NIC", layer: "L1 + L2", reads: "Its own 48-bit MAC address", color: "#22d3ee", desc: "The card that connects a host to the network. It has a burned-in MAC and turns bits into electrical, light, or radio signals." },
  { name: "Hub", layer: "L1", reads: "Nothing, only signals", color: "#fb7185", desc: "A brainless multiport repeater. It copies every signal to all other ports, so collisions are common. Legacy." },
  { name: "Switch", layer: "L2", reads: "Destination MAC address", color: "#22d3ee", desc: "Learns source MACs into a CAM table and forwards frames only to the right port. Types: Ethernet (standard), ATM, Frame-Relay (legacy)." },
  { name: "Router", layer: "L3", reads: "Destination IP address", color: "#34d399", desc: "Connects different networks. Checks its routing table (prefix, next hop, exit interface) to pick a path." },
  { name: "Multilayer switch", layer: "L2 + L3", reads: "MAC and IP", color: "#c084fc", desc: "Switches at wire speed and routes between VLANs inside a building without a separate router." },
  { name: "Firewall", layer: "L3, L4, L7", reads: "IPs, ports, and sometimes app data", color: "#f43f5e", desc: "Checks traffic against rules and drops what is not allowed. Software (iptables, UFW) or hardware (Palo Alto, Fortinet)." },
];

const domainRows = [
  ["Hub", "Layer 1", "None (signals)", "1 for all ports", "1"],
  ["Switch", "Layer 2", "MAC", "1 per port", "1 per VLAN"],
  ["Router", "Layer 3", "IP", "1 per interface", "1 per interface"],
];

/* ------- topology data ------- */

type TNode = { x: number; y: number; l: string; k?: "pc" | "hub" | "pt" | "term" };
type Topo = {
  id: string;
  name: string;
  tag: string;
  color: string;
  desc: string;
  nodes: TNode[];
  edges: [number, number][];
  dashed?: boolean;
  center?: string;
  pros: string;
  cons: string;
  use: string;
};

const poly = (n: number, cx: number, cy: number, r: number, label: (i: number) => string): TNode[] =>
  Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: Math.round(cx + r * Math.cos(a)), y: Math.round(cy + r * Math.sin(a)), l: label(i) };
  });

const pairs = (n: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
  return out;
};

const topos: Topo[] = [
  {
    id: "p2p", name: "Point-to-point", tag: "Direct link", color: "#34d399", dashed: true,
    desc: "A dedicated link between exactly two nodes, with no switch or hub in between.",
    nodes: [{ x: 70, y: 100, l: "A" }, { x: 270, y: 100, l: "B" }], edges: [[0, 1]],
    pros: "Full dedicated throughput. Almost no setup.", cons: "Only two machines. It cannot grow.", use: "Two PCs joined with one cable, a leased line between two offices.",
  },
  {
    id: "bus", name: "Bus", tag: "Shared backbone", color: "#22d3ee",
    desc: "Every host taps into one backbone cable. Terminators at both ends stop signal reflection.",
    nodes: [
      { x: 25, y: 100, l: "T", k: "term" }, { x: 80, y: 100, l: "", k: "pt" }, { x: 170, y: 100, l: "", k: "pt" }, { x: 260, y: 100, l: "", k: "pt" }, { x: 315, y: 100, l: "T", k: "term" },
      { x: 80, y: 40, l: "PC1" }, { x: 170, y: 160, l: "PC2" }, { x: 260, y: 40, l: "PC3" },
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [2, 6], [3, 7]],
    pros: "Very little cable. Cheap for small, temporary setups.", cons: "One cable cut stops everyone. Hard to troubleshoot. Collisions grow.", use: "Old 10BASE2 Ethernet. Today only in teaching and legacy systems.",
  },
  {
    id: "ring", name: "Ring", tag: "Token passing", color: "#c084fc", center: "token →",
    desc: "Nodes form a loop. A token passes from neighbor to neighbor and only the holder may send.",
    nodes: poly(5, 170, 100, 68, (i) => `N${i + 1}`), edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]],
    pros: "Token passing means no collisions. Fair access.", cons: "One broken node or cable can break the loop (unless it is a dual ring).", use: "Token Ring and FDDI. Metro fiber rings use the same idea.",
  },
  {
    id: "star", name: "Star", tag: "Modern standard", color: "#10a37f",
    desc: "Every host has its own cable to a central switch. This is how almost every LAN is built today.",
    nodes: [{ x: 170, y: 100, l: "SWITCH", k: "hub" }, { x: 170, y: 30, l: "A" }, { x: 290, y: 100, l: "B" }, { x: 170, y: 170, l: "C" }, { x: 50, y: 100, l: "D" }],
    edges: [[0, 1], [0, 2], [0, 3], [0, 4]],
    pros: "Easy to troubleshoot. A bad cable affects only one PC. Easy to add hosts.", cons: "The central switch is a single point of failure.", use: "Home Wi-Fi router, office and lab LANs.",
  },
  {
    id: "ext", name: "Extended star", tag: "Hierarchical tree", color: "#60a5fa",
    desc: "Several stars linked by connecting access switches up to a core switch.",
    nodes: [
      { x: 170, y: 28, l: "CORE", k: "hub" }, { x: 90, y: 100, l: "SW1", k: "hub" }, { x: 250, y: 100, l: "SW2", k: "hub" },
      { x: 45, y: 170, l: "PC" }, { x: 135, y: 170, l: "PC" }, { x: 205, y: 170, l: "PC" }, { x: 295, y: 170, l: "PC" },
    ],
    edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]],
    pros: "Scales to hundreds of hosts. Faults stay inside one branch.", cons: "Needs fast uplinks to avoid congestion. The core is critical.", use: "University and enterprise LANs, CAN backbones.",
  },
  {
    id: "mesh", name: "Full mesh", tag: "Full redundancy", color: "#fb7185", center: "10 links",
    desc: "Every node has a direct link to every other node.",
    nodes: poly(5, 170, 100, 72, (i) => String.fromCharCode(65 + i)), edges: pairs(5),
    pros: "Highest fault tolerance. If one link fails, others carry the data.", cons: "Very costly. Needs n(n−1)/2 links and n−1 ports per node.", use: "Core routers of an ISP, critical backbone links.",
  },
];

const securityRows = [
  { dev: "Hub", color: "#fb7185", risk: "Every device hears every frame, so anyone can sniff traffic.", fix: "Replace with a switch.", cmd: "Wireshark (on your own lab)" },
  { dev: "Switch", color: "#22d3ee", risk: "MAC flooding fills the CAM table. ARP spoofing redirects traffic.", fix: "Port security, dynamic ARP inspection, VLANs.", cmd: "show mac address-table" },
  { dev: "Router", color: "#34d399", risk: "Default passwords, open management ports, wrong routes.", fix: "Change defaults, restrict admin access, review routes.", cmd: "show ip route" },
  { dev: "Firewall", color: "#f43f5e", risk: "Any-any rules or forgotten allow rules let danger in.", fix: "Default deny. Allow only what is needed. Review rules often.", cmd: "sudo ufw status verbose" },
  { dev: "VPN", color: "#4ade80", risk: "Stolen credentials or weak keys expose the whole intranet.", fix: "Use MFA, strong keys, and least privilege.", cmd: "wg show" },
  { dev: "Wi-Fi (PAN/LAN)", color: "#34d399", risk: "Fake access points (evil twin) and open networks.", fix: "Use WPA3 or WPA2, and a VPN on public Wi-Fi.", cmd: "nmcli dev wifi" },
];

const quiz = [
  { q: "A college links its library, hostels, and CS lab, all owned by the college, over fiber. Which network is it?", options: ["LAN", "CAN", "MAN"], answer: 1, why: "Several LANs in different buildings under one owner make a Campus Area Network." },
  { q: "Which device sends a frame only to the port that matches the destination MAC?", options: ["Hub", "Switch", "Repeater"], answer: 1, why: "A switch learns MACs in its CAM table. A hub copies everything to every port." },
  { q: "How many cables does a full mesh of 6 computers need?", options: ["6", "12", "15"], answer: 2, why: "n(n−1)/2 = 6 × 5 / 2 = 15 links." },
  { q: "Remote staff reach the office intranet from a cafe through an encrypted tunnel. What is this?", options: ["SAN", "PAN", "VPN"], answer: 2, why: "A VPN builds an encrypted logical tunnel across the public Internet." },
  { q: "Which topology is the modern standard for LANs?", options: ["Bus", "Ring", "Star"], answer: 2, why: "Each host connects to a central switch. It is easy to manage and one bad cable affects one PC." },
];

const sections = [
  { id: "overview", label: "Overview" },
  { id: "types", label: "Network types" },
  { id: "devices", label: "Devices" },
  { id: "topologies", label: "Topologies" },
  { id: "security", label: "Security" },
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

function Cmd({ children }: { children: React.ReactNode }) {
  return <code className="inline-block rounded-md border border-[#3e3f4b] bg-[#121113] px-2 py-1 font-mono text-xs text-[#10a37f]">{children}</code>;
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

/* ---------- Distance continuum (clickable) ---------- */

function Continuum({ active, onSelect }: { active: string; onSelect: (id: string) => void }) {
  return (
    <svg viewBox="0 0 780 200" role="group" aria-label="Network types from smallest to largest" className="h-auto w-full">
      <defs>
        <linearGradient id="axis" x1="0" x2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#fb7185" />
        </linearGradient>
      </defs>
      <line x1="20" y1="100" x2="760" y2="100" stroke="url(#axis)" strokeWidth="4" strokeOpacity=".55" />
      <text x="20" y="190" fill="#8e8ea0" fontSize="11">Smaller, private, faster</text>
      <text x="760" y="190" fill="#8e8ea0" fontSize="11" textAnchor="end">Larger, shared, more delay</text>
      {continuum.map((n) => {
        const t = netTypes.find((x) => x.id === n.id)!;
        const sel = active === n.id;
        return (
          <g
            key={n.id}
            role="button"
            tabIndex={0}
            aria-pressed={sel}
            aria-label={`${t.title}, ${t.range}`}
            onClick={() => onSelect(n.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(n.id);
              }
            }}
            className="cursor-pointer outline-none"
          >
            <circle cx={n.x} cy="100" r={n.r + (sel ? 6 : 0)} fill={t.color} fillOpacity={sel ? ".25" : ".12"} stroke={t.color} strokeWidth={sel ? 3 : 1.5} />
            <text x={n.x} y="105" fill="#ececf1" fontSize="13" fontWeight="800" textAnchor="middle">{n.id}</text>
            <text x={n.x} y="38" fill={t.color} fontSize="12" fontWeight="700" textAnchor="middle">{n.name}</text>
            <text x={n.x} y="158" fill="#a1a1aa" fontSize="11" textAnchor="middle">{n.range}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Internet vs Intranet ---------- */

function ZoneDiagram() {
  return (
    <svg viewBox="0 0 760 240" role="img" aria-label="A firewall separates the public Internet from a private office network" className="h-auto w-full">
      <rect x="10" y="10" width="320" height="220" rx="16" fill="#1c1917" stroke="#fb7185" strokeWidth="2" strokeDasharray="6 4" />
      <text x="28" y="38" fill="#fb7185" fontSize="13" fontWeight="800">PUBLIC · Internet</text>
      <text x="28" y="56" fill="#a1a1aa" fontSize="11">Anyone can connect. Untrusted.</text>
      <circle cx="90" cy="140" r="38" fill="#292524" stroke="#fb7185" />
      <text x="90" y="138" fill="#ececf1" fontSize="11" fontWeight="700" textAnchor="middle">Web</text>
      <text x="90" y="153" fill="#ececf1" fontSize="11" fontWeight="700" textAnchor="middle">Server</text>
      <circle cx="250" cy="140" r="38" fill="#292524" stroke="#fb7185" />
      <text x="250" y="138" fill="#ececf1" fontSize="11" fontWeight="700" textAnchor="middle">Public</text>
      <text x="250" y="153" fill="#ececf1" fontSize="11" fontWeight="700" textAnchor="middle">User</text>
      <line x1="128" y1="140" x2="212" y2="140" stroke="#fb7185" strokeWidth="2" strokeDasharray="4 3" />

      <rect x="345" y="10" width="70" height="220" rx="10" fill="#7f1d1d" stroke="#f43f5e" strokeWidth="2" />
      <text x="380" y="120" fill="#fff" fontSize="12" fontWeight="800" textAnchor="middle" transform="rotate(-90 380 120)">FIREWALL</text>

      <rect x="430" y="10" width="320" height="220" rx="16" fill="#062e24" stroke="#10a37f" strokeWidth="2" />
      <text x="448" y="38" fill="#34d399" fontSize="13" fontWeight="800">PRIVATE · Intranet</text>
      <text x="448" y="56" fill="#6ee7b7" fontSize="11">Staff only. Rules decide who enters.</text>
      <circle cx="510" cy="140" r="38" fill="#064e3b" stroke="#10a37f" />
      <text x="510" y="138" fill="#ececf1" fontSize="11" fontWeight="700" textAnchor="middle">Office</text>
      <text x="510" y="153" fill="#ececf1" fontSize="11" fontWeight="700" textAnchor="middle">Server</text>
      <circle cx="670" cy="140" r="38" fill="#064e3b" stroke="#10a37f" />
      <text x="670" y="138" fill="#ececf1" fontSize="11" fontWeight="700" textAnchor="middle">Staff</text>
      <text x="670" y="153" fill="#ececf1" fontSize="11" fontWeight="700" textAnchor="middle">PC</text>
      <line x1="548" y1="140" x2="632" y2="140" stroke="#10a37f" strokeWidth="3" />
    </svg>
  );
}

/* ---------- Topology renderer ---------- */

function TopoSvg({ t }: { t: Topo }) {
  return (
    <svg viewBox="0 0 340 200" role="img" aria-label={`${t.name} topology diagram`} className="h-auto w-full max-w-md">
      {t.edges.map(([a, b], i) => (
        <line key={i} x1={t.nodes[a].x} y1={t.nodes[a].y} x2={t.nodes[b].x} y2={t.nodes[b].y} stroke={t.color} strokeOpacity=".8" strokeWidth={t.id === "bus" && b <= 4 && a <= 3 ? 5 : 2.5} strokeDasharray={t.dashed ? "6 4" : undefined} />
      ))}
      {t.center && <text x="170" y="104" fill={t.color} fontSize="12" fontWeight="800" textAnchor="middle">{t.center}</text>}
      {t.nodes.map((n, i) => {
        if (n.k === "pt") return <circle key={i} cx={n.x} cy={n.y} r="4" fill={t.color} />;
        if (n.k === "term") return <rect key={i} x={n.x - 5} y={n.y - 14} width="10" height="28" rx="2" fill="#ef4444" />;
        if (n.k === "hub")
          return (
            <g key={i}>
              <rect x={n.x - 34} y={n.y - 15} width="68" height="30" rx="8" fill={t.color} fillOpacity=".2" stroke={t.color} strokeWidth="2" />
              <text x={n.x} y={n.y + 4} fill="#ececf1" fontSize="10.5" fontWeight="800" textAnchor="middle">{n.l}</text>
            </g>
          );
        return (
          <g key={i}>
            <circle cx={n.x} cy={n.y} r="17" fill="#121113" stroke={t.color} strokeWidth="2" />
            <text x={n.x} y={n.y + 4} fill="#ececf1" fontSize="10.5" fontWeight="700" textAnchor="middle">{n.l}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Hub / Switch / Router simulator ---------- */

type Mode = "hub" | "switch" | "router";
const pcs = [
  { id: 1, mac: "AA:01", ip: "10.0.1.1", x: 80, y: 55, sub: "A" },
  { id: 2, mac: "AA:02", ip: "10.0.1.2", x: 80, y: 245, sub: "A" },
  { id: 3, mac: "AA:03", ip: "10.0.2.1", x: 440, y: 55, sub: "B" },
  { id: 4, mac: "AA:04", ip: "10.0.2.2", x: 440, y: 245, sub: "B" },
];
const modeInfo: Record<Mode, { label: string; color: string; layer: string; reads: string }> = {
  hub: { label: "Hub", color: "#fb7185", layer: "Layer 1", reads: "reads nothing" },
  switch: { label: "Switch", color: "#22d3ee", layer: "Layer 2", reads: "reads the destination MAC" },
  router: { label: "Router", color: "#34d399", layer: "Layer 3", reads: "reads the destination IP" },
};

function Simulator() {
  const [mode, setMode] = useState<Mode>("hub");
  const [src, setSrc] = useState(1);
  const [dst, setDst] = useState(3);
  const [table, setTable] = useState<Record<number, boolean>>({});
  const [result, setResult] = useState<{ got: number[]; note: string } | null>(null);
  const info = modeInfo[mode];

  const changeMode = (m: Mode) => {
    setMode(m);
    setTable({});
    setResult(null);
  };

  const send = () => {
    if (src === dst) {
      setResult({ got: [], note: "Pick a different destination. A PC does not send a frame to itself." });
      return;
    }
    const others = pcs.map((p) => p.id).filter((id) => id !== src);
    const s = pcs.find((p) => p.id === src)!;
    const d = pcs.find((p) => p.id === dst)!;
    if (mode === "hub") {
      setResult({ got: others, note: `The hub repeats the signal out of every other port. Only PC${dst} keeps it, but every PC received a copy, so anyone could capture it.` });
    } else if (mode === "switch") {
      const known = table[dst];
      setTable({ ...table, [src]: true });
      setResult(
        known
          ? { got: [dst], note: `The switch already knows ${d.mac} is on port ${dst}, so it forwards the frame to that port only.` }
          : { got: others, note: `${d.mac} is not in the CAM table yet, so the switch floods the frame once. It also learned that ${s.mac} lives on port ${src}. Send a reply from PC${dst} and the next frame will go to one port.` }
      );
    } else if (s.sub === d.sub) {
      setResult({ got: [dst], note: `Both PCs are in Subnet ${s.sub}, so the frame stays local. The router is not involved.` });
    } else {
      setResult({ got: [dst], note: `${s.ip} and ${d.ip} are in different subnets. The PC sends to its default gateway, the router checks its routing table, and forwards out the interface for Subnet ${d.sub}. Broadcasts never cross it.` });
    }
  };

  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(modeInfo) as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => changeMode(m)}
            aria-pressed={mode === m}
            className="rounded-xl border-2 px-4 py-2 text-sm font-bold transition"
            style={{ borderColor: mode === m ? modeInfo[m].color : "#3e3f4b", backgroundColor: mode === m ? `${modeInfo[m].color}22` : "transparent", color: mode === m ? modeInfo[m].color : "#c5c5d2" }}
          >
            {modeInfo[m].label}
          </button>
        ))}
        <p className="ml-auto text-sm text-[#a1a1aa]">{info.layer}: {info.reads}</p>
      </div>

      <div className="mt-4 rounded-xl bg-[#121113] p-2 md:p-4">
        <svg viewBox="0 0 520 300" role="img" aria-label={`${info.label} forwarding simulation`} className="h-auto w-full">
          {pcs.map((p) => {
            const hit = result?.got.includes(p.id);
            return <line key={p.id} x1={p.x} y1={p.y} x2="260" y2="150" stroke={hit ? info.color : "#3e3f4b"} strokeWidth={hit ? 4 : 2} strokeDasharray={hit ? undefined : "5 5"} />;
          })}
          <rect x="200" y="122" width="120" height="56" rx="12" fill={`${info.color}22`} stroke={info.color} strokeWidth="2.5" />
          <text x="260" y="146" fill="#ececf1" fontSize="14" fontWeight="800" textAnchor="middle">{info.label.toUpperCase()}</text>
          <text x="260" y="164" fill={info.color} fontSize="10.5" textAnchor="middle">{mode === "router" ? "routing table" : mode === "switch" ? "CAM table" : "no memory"}</text>
          {pcs.map((p) => {
            const hit = result?.got.includes(p.id);
            const isSrc = p.id === src;
            return (
              <g key={p.id}>
                <rect x={p.x - 62} y={p.y - 24} width="124" height="48" rx="10" fill={hit ? `${info.color}33` : "#202123"} stroke={isSrc ? "#ececf1" : hit ? info.color : "#3e3f4b"} strokeWidth={isSrc ? 2.5 : 1.5} />
                <text x={p.x} y={p.y - 4} fill="#ececf1" fontSize="12" fontWeight="800" textAnchor="middle">PC{p.id}{isSrc ? " · sender" : ""}</text>
                <text x={p.x} y={p.y + 13} fill="#a1a1aa" fontSize="10" textAnchor="middle">{mode === "router" ? p.ip : p.mac}</text>
              </g>
            );
          })}
          {mode === "router" && (
            <>
              <text x="80" y="108" fill="#8e8ea0" fontSize="10" textAnchor="middle">Subnet A</text>
              <text x="440" y="108" fill="#8e8ea0" fontSize="10" textAnchor="middle">Subnet B</text>
            </>
          )}
        </svg>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-[#8e8ea0]">From</span>
          {pcs.map((p) => (
            <button key={p.id} onClick={() => setSrc(p.id)} aria-pressed={src === p.id} className={`rounded-lg border-2 px-3 py-1.5 font-semibold transition ${src === p.id ? "border-[#10a37f] bg-[#10a37f]/15 text-[#10a37f]" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>PC{p.id}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[#8e8ea0]">To</span>
          {pcs.map((p) => (
            <button key={p.id} onClick={() => setDst(p.id)} aria-pressed={dst === p.id} className={`rounded-lg border-2 px-3 py-1.5 font-semibold transition ${dst === p.id ? "border-[#10a37f] bg-[#10a37f]/15 text-[#10a37f]" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>PC{p.id}</button>
          ))}
        </div>
        <button onClick={send} className="rounded-xl bg-[#4ade80] px-5 py-2 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Send frame</button>
        {mode === "switch" && (
          <button onClick={() => { setTable({}); setResult(null); }} className="rounded-xl border-2 border-[#2d2d30] px-4 py-2 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f]">Clear CAM table</button>
        )}
      </div>

      <div aria-live="polite" className="mt-4 grid gap-4 lg:grid-cols-[1fr_220px]">
        <p className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
          {result ? result.note : "Choose a sender and a receiver, then press Send frame to see who gets a copy."}
        </p>
        {mode === "switch" && (
          <div className="rounded-xl bg-[#121113] p-4 text-xs">
            <p className="font-bold text-[#22d3ee]">CAM table</p>
            {Object.keys(table).length === 0 ? (
              <p className="mt-2 text-[#8e8ea0]">Empty. The switch has learned nothing yet.</p>
            ) : (
              <ul className="mt-2 space-y-1 font-mono text-[#c5c5d2]">
                {Object.keys(table).map((id) => (
                  <li key={id}>{pcs[Number(id) - 1].mac} → port {id}</li>
                ))}
              </ul>
            )}
          </div>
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

export default function Module01IntroToNetworking() {
  const [activeSection, setActiveSection] = useState("overview");
  const [activeType, setActiveType] = useState("LAN");
  const [typeFilter, setTypeFilter] = useState("All");
  const [activeTopo, setActiveTopo] = useState("star");
  const [nodeCount, setNodeCount] = useState(6);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const navRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const type = netTypes.find((t) => t.id === activeType) ?? netTypes[1];
  const topo = topos.find((t) => t.id === activeTopo) ?? topos[3];
  const filteredTypes = netTypes.filter((t) => {
    if (typeFilter === "All") return true;
    if (typeFilter === "Private") return /private|person|one/i.test(t.owner) && !/many|city/i.test(t.owner);
    return /many|city|isp/i.test(t.owner);
  });

  const meshLinks = (nodeCount * (nodeCount - 1)) / 2;
  const compare = [
    { label: "Full mesh", links: meshLinks, color: "#fb7185" },
    { label: "Ring", links: nodeCount, color: "#c084fc" },
    { label: "Star", links: nodeCount, color: "#10a37f" },
    { label: "Bus", links: 1, color: "#22d3ee" },
  ];
  const maxLinks = Math.max(meshLinks, 1);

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
          <span className="text-[#c5c5d2]">Introduction to Networking</span>
        </nav>

        {/* HERO */}
        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Module 01</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">Foundations</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">Introduction to Networking</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              What a network is, how big networks get, what each device does, and how cables are laid out. Click, send, and compare to learn it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => goToSection("types")} className="rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Start with network types <span aria-hidden="true">→</span></button>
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
          <SectionHeading eyebrow="01 · Core idea" title="What is a network?" description="A network is devices linked together to share information and resources. Networking is the work of building and looking after it." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">Network (the thing)</h3>
              <p className="mt-3 text-sm leading-7 text-[#c5c5d2]">A group of connected devices (PCs, laptops, servers, printers) linked by cables or wireless signals.</p>
              <Bullets color="#10a37f" items={["Share information: files, databases, video, web pages.", "Share resources: printers, central storage (NAS), cloud computing."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-cyan-300">Networking (the job)</h3>
              <p className="mt-3 text-sm leading-7 text-[#c5c5d2]">Designing, configuring, securing, and troubleshooting that network so it runs 24/7.</p>
              <Bullets color="#22d3ee" items={["Traffic control: find the fastest path and avoid bottlenecks.", "Security and rules: firewalls, access control, and activity logs."]} />
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">6 advantages of networks</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {advantages.map((a) => (
              <div key={a.title} className="rounded-xl border border-[#2d2d30] bg-[#202123] p-4">
                <p className="text-xl" aria-hidden="true">{a.icon}</p>
                <p className="mt-1 font-bold">{a.title}</p>
                <p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{a.desc}</p>
              </div>
            ))}
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Six words you will hear all the time</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {terms.map((t) => (
              <div key={t.t} className="rounded-xl bg-[#121113] p-4">
                <p className="text-sm font-bold text-[#10a37f]">{t.t}</p>
                <p className="mt-1 text-sm leading-6 text-[#c5c5d2]">{t.d}</p>
              </div>
            ))}
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Internet, intranet, and extranet</h3>
          <div className="mx-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123] p-3 md:p-6">
            <ZoneDiagram />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card className="border-rose-400/30">
              <p className="font-bold text-rose-300">Internet (public)</p>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">Open to every device with an ISP. It is untrusted, so protect your own devices.</p>
            </Card>
            <Card className="border-[#10a37f]/40">
              <p className="font-bold text-[#10a37f]">Intranet (private)</p>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">Only for the staff or students of one organisation. Outsiders need a VPN and must pass the firewall.</p>
            </Card>
            <Card className="border-amber-300/30">
              <p className="font-bold text-amber-200">Extranet (shared)</p>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">A slice of the private network opened to trusted partners, such as suppliers, with limited access.</p>
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Two ways to organise computers</h3>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between gap-3">
                <p className="text-lg font-bold">Client–server</p>
                <span className="rounded-full bg-[#10a37f]/15 px-3 py-1 text-xs font-bold text-[#10a37f]">Centralised</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-[#c5c5d2]">Clients ask. A strong server answers. Think of a hotel front desk that issues one key card for every door you may enter.</p>
              <Bullets color="#10a37f" items={["A domain controller (Active Directory) manages users and policies.", "Single sign-on: one login works on every workstation.", "Best for colleges, banks, offices, and security labs."]} />
            </Card>
            <Card>
              <div className="flex items-center justify-between gap-3">
                <p className="text-lg font-bold">Peer-to-peer</p>
                <span className="rounded-full bg-cyan-400/15 px-3 py-1 text-xs font-bold text-cyan-300">Decentralised</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-[#c5c5d2]">Every computer is equal. Think of roommates who each have their own room and keys.</p>
              <Bullets color="#22d3ee" items={["Accounts live only on each machine (local SAM). A password change on PC1 means nothing to PC2.", "No central control and weaker security.", "Best for small home or dorm setups (about 10 computers or fewer)."]} />
            </Card>
          </div>
        </section>

        {/* 02 TYPES */}
        <section id="types" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="02 · Scale" title="Seven types of networks" description="Five types are sorted by distance. SAN and VPN are defined by their purpose. Click a bubble to read about it." />
          <div className="rounded-2xl border-2 border-[#2d2d30] bg-[#202123] p-3 md:p-6">
            <Continuum active={activeType} onSelect={setActiveType} />
            <div className="mt-2 flex flex-wrap gap-2">
              {netTypes.filter((t) => t.id === "SAN" || t.id === "VPN").map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveType(t.id)}
                  aria-pressed={activeType === t.id}
                  className="rounded-xl border-2 px-4 py-2 text-sm font-bold transition"
                  style={{ borderColor: activeType === t.id ? t.color : "#3e3f4b", backgroundColor: activeType === t.id ? `${t.color}22` : "transparent", color: activeType === t.id ? t.color : "#c5c5d2" }}
                >
                  {t.id} · purpose-based
                </button>
              ))}
            </div>
          </div>

          <div aria-live="polite" className="mt-4 rounded-2xl border-2 bg-[#202123] p-5 md:p-7" style={{ borderColor: `${type.color}88` }}>
            <p className="text-sm font-bold uppercase tracking-widest" style={{ color: type.color }}>{type.badge} · {type.range}</p>
            <h3 className="mt-1 text-2xl font-bold">{type.title}</h3>
            <p className="mt-3 max-w-3xl leading-7 text-[#c5c5d2]">{type.desc}</p>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Real examples</p><p className="mt-1 text-sm leading-6 text-[#ececf1]">{type.examples}</p></div>
              <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Typical medium</p><p className="mt-1 text-sm leading-6 text-[#ececf1]">{type.medium}</p></div>
              <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Who owns it</p><p className="mt-1 text-sm leading-6 text-[#ececf1]">{type.owner}</p></div>
            </div>
            <p className="mt-4 text-sm font-bold text-[#10a37f]">Remember: <span className="font-semibold text-[#ececf1]">{type.revise}</span></p>
          </div>

          <Card className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-bold">Compare them</h3>
              <div className="flex gap-2">
                {["All", "Private", "Shared"].map((f) => (
                  <button key={f} onClick={() => setTypeFilter(f)} aria-pressed={typeFilter === f} className={`rounded-xl px-4 py-2 text-sm font-bold transition ${typeFilter === f ? "bg-[#10a37f] text-zinc-950" : "border-2 border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>{f}</button>
                ))}
              </div>
            </div>
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                  <tr><th className="px-4 py-3">Type</th><th className="px-4 py-3">Range</th><th className="px-4 py-3">Scope</th><th className="px-4 py-3">Owner</th></tr>
                </thead>
                <tbody>
                  {filteredTypes.map((t) => (
                    <tr key={t.id} onClick={() => setActiveType(t.id)} className="cursor-pointer border-t border-[#2d2d30] transition hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-bold" style={{ color: t.color }}>{t.badge}</td>
                      <td className="px-4 py-3 text-[#c5c5d2]">{t.range}</td>
                      <td className="px-4 py-3 text-[#a1a1aa]">{t.scope}</td>
                      <td className="px-4 py-3 text-[#a1a1aa]">{t.owner}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        {/* 03 DEVICES */}
        <section id="devices" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="03 · Hardware" title="Network devices and how they decide" description="Each device works at a layer and uses a different address to forward data. Try the simulator to see the difference." />
          <Simulator />

          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {devices.map((d) => (
              <Card key={d.name}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold" style={{ color: d.color }}>{d.name}</h3>
                  <span className="rounded-md border border-[#3e3f4b] bg-[#121113] px-2 py-0.5 text-xs font-semibold text-[#c5c5d2]">{d.layer}</span>
                </div>
                <p className="mt-3 text-sm leading-6 text-[#c5c5d2]">{d.desc}</p>
                <p className="mt-3 text-xs text-[#8e8ea0]"><span className="font-bold text-[#ececf1]">Looks at:</span> {d.reads}</p>
              </Card>
            ))}
          </div>

          <Card className="mt-5">
            <h3 className="text-xl font-bold">Collision and broadcast domains</h3>
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                  <tr><th className="px-4 py-3">Device</th><th className="px-4 py-3">Layer</th><th className="px-4 py-3">Reads</th><th className="px-4 py-3">Collision domains</th><th className="px-4 py-3">Broadcast domains</th></tr>
                </thead>
                <tbody className="text-[#c5c5d2]">
                  {domainRows.map((r) => (
                    <tr key={r[0]} className="border-t border-[#2d2d30]">
                      <td className="px-4 py-3 font-bold text-[#10a37f]">{r[0]}</td>
                      {r.slice(1).map((c, ci) => <td key={`${r[0]}-${ci}`} className="px-4 py-3">{c}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#a1a1aa]">A collision domain is where two senders can clash. A broadcast domain is everyone who hears a broadcast. Routers split both.</p>
          </Card>
        </section>

        {/* 04 TOPOLOGIES */}
        <section id="topologies" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="04 · Layout" title="Network topologies" description="Physical topology is how the cables are laid out. Logical topology is how data flows and who controls logins. Pick a layout to compare." />
          <div className="grid gap-5 xl:grid-cols-[220px_minmax(0,1fr)]">
            <div className="flex gap-2 overflow-x-auto xl:flex-col xl:overflow-visible">
              {topos.map((t, i) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTopo(t.id)}
                  aria-pressed={activeTopo === t.id}
                  className="shrink-0 rounded-xl border-2 px-4 py-3 text-left text-sm font-bold transition"
                  style={{ borderColor: activeTopo === t.id ? t.color : "#2d2d30", backgroundColor: activeTopo === t.id ? `${t.color}1f` : "#202123", color: activeTopo === t.id ? t.color : "#c5c5d2" }}
                >
                  {i + 1}. {t.name}
                </button>
              ))}
            </div>

            <div aria-live="polite" className="rounded-2xl border-2 bg-[#202123] p-5 md:p-7" style={{ borderColor: `${topo.color}88` }}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-2xl font-bold">{topo.name}</h3>
                <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ backgroundColor: `${topo.color}22`, color: topo.color }}>{topo.tag}</span>
              </div>
              <p className="mt-2 text-[#c5c5d2]">{topo.desc}</p>
              <div className="mt-4 flex justify-center rounded-xl bg-[#121113] p-3"><TopoSvg t={topo} /></div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-emerald-400/5 p-4"><p className="text-sm font-bold text-emerald-300">Advantage</p><p className="mt-1 text-sm leading-6 text-[#c5c5d2]">{topo.pros}</p></div>
                <div className="rounded-xl bg-rose-400/5 p-4"><p className="text-sm font-bold text-rose-300">Drawback</p><p className="mt-1 text-sm leading-6 text-[#c5c5d2]">{topo.cons}</p></div>
              </div>
              <p className="mt-4 text-sm text-[#a1a1aa]"><span className="font-bold text-[#ececf1]">Where you see it:</span> {topo.use}</p>
            </div>
          </div>

          <Card className="mt-5">
            <h3 className="text-xl font-bold">How many links do you need?</h3>
            <p className="mt-2 text-sm text-[#a1a1aa]">Move the slider. Full mesh grows fast: n × (n − 1) ÷ 2.</p>
            <div className="mt-4 flex items-center gap-4">
              <input
                type="range" min={2} max={12} value={nodeCount} onChange={(e) => setNodeCount(Number(e.target.value))}
                aria-label="Number of computers" className="h-2 w-full max-w-sm cursor-pointer accent-[#10a37f]"
              />
              <span className="w-28 text-sm font-bold text-[#10a37f]">{nodeCount} computers</span>
            </div>
            <div className="mt-5 space-y-3">
              {compare.map((c) => (
                <div key={c.label} className="flex items-center gap-3 text-sm">
                  <span className="w-20 shrink-0 font-semibold text-[#c5c5d2]">{c.label}</span>
                  <div className="h-5 flex-1 overflow-hidden rounded-full bg-[#121113]">
                    <div className="h-full rounded-full transition-all duration-300" style={{ width: `${Math.max((c.links / maxLinks) * 100, 3)}%`, backgroundColor: c.color }} />
                  </div>
                  <span className="w-20 shrink-0 text-right font-mono font-bold" style={{ color: c.color }}>{c.links} {c.links === 1 ? "cable" : "links"}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-[#8e8ea0]">Star counts one cable per host to the switch. Bus counts the shared backbone as one cable plus a short drop for each host.</p>
          </Card>

          <Card className="mt-4 border-[#10a37f]/30 bg-[#10a37f]/5">
            <h3 className="font-bold text-[#10a37f]">Easy way to remember</h3>
            <p className="mt-2 text-sm leading-7 text-[#c5c5d2]">Physical = where the wires go. Logical = who is in charge (workgroup or domain) and how the data moves. The same cables can carry either logical design.</p>
          </Card>
        </section>

        {/* 05 SECURITY */}
        <section id="security" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="05 · Security view" title="Where each device can go wrong" description="Knowing the device tells you the typical weakness and the typical fix. Defenders and testers both start here." />
          <Card className="border-rose-400/30 bg-rose-400/5">
            <p className="text-sm leading-6 text-[#c5c5d2]"><span className="font-bold text-rose-300">Rule one:</span> only test networks you own or have written permission to test.</p>
          </Card>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {securityRows.map((s) => (
              <Card key={s.dev}>
                <h3 className="font-bold" style={{ color: s.color }}>{s.dev}</h3>
                <div className="mt-3 border-l-2 border-rose-400 pl-3">
                  <p className="text-xs font-bold text-rose-300">Risk</p>
                  <p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{s.risk}</p>
                </div>
                <div className="mt-3 border-l-2 border-emerald-400 pl-3">
                  <p className="text-xs font-bold text-emerald-300">Defence</p>
                  <p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{s.fix}</p>
                </div>
                <div className="mt-3"><Cmd>{s.cmd}</Cmd></div>
              </Card>
            ))}
          </div>
          <Card className="mt-4">
            <h3 className="text-xl font-bold">Commands to try on your own PC</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {[
                { what: "See your IP and MAC", cmds: ["ip a", "ipconfig /all"] },
                { what: "Check your gateway", cmds: ["ip route", "route print"] },
                { what: "See devices on your LAN", cmds: ["arp -a", "ip neigh"] },
                { what: "Test a path", cmds: ["ping 8.8.8.8", "traceroute 8.8.8.8"] },
              ].map((c) => (
                <div key={c.what} className="rounded-xl bg-[#121113] p-4">
                  <p className="text-sm font-bold">{c.what}</p>
                  <div className="mt-2 flex flex-wrap gap-2">{c.cmds.map((x) => <Cmd key={x}>{x}</Cmd>)}</div>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* 06 REVISION */}
        <section id="revise" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="06 · Revise" title="Cheat sheet and quick quiz" description="Read this before an exam or an interview. Then test yourself." />
          <div className="overflow-x-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                <tr><th className="px-4 py-4">Network</th><th className="px-4 py-4">Range</th><th className="px-4 py-4">Remember</th></tr>
              </thead>
              <tbody>
                {netTypes.map((t) => (
                  <tr key={t.id} className="border-t border-[#2d2d30]">
                    <td className="px-4 py-3 font-bold" style={{ color: t.color }}>{t.badge} · {t.title.replace(" Network", "")}</td>
                    <td className="px-4 py-3 text-[#c5c5d2]">{t.range}</td>
                    <td className="px-4 py-3 text-[#a1a1aa]">{t.revise}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card><p className="font-bold text-[#10a37f]">Size order</p><p className="mt-2 text-sm leading-6 text-[#c5c5d2]">PAN → LAN → CAN → MAN → WAN, from one desk to the whole world.</p></Card>
            <Card><p className="font-bold text-cyan-300">Device order</p><p className="mt-2 text-sm leading-6 text-[#c5c5d2]">Hub (L1, signals) → Switch (L2, MAC) → Router (L3, IP).</p></Card>
            <Card><p className="font-bold text-purple-300">Mesh formula</p><p className="mt-2 text-sm leading-6 text-[#c5c5d2]">Links = n(n−1)/2. Ports per node = n−1.</p></Card>
          </div>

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
                            className={`rounded-xl border-2 px-4 py-2.5 text-sm font-semibold transition ${isPicked ? (isRight ? "border-[#10a37f] bg-[#10a37f]/10 text-emerald-200" : "border-rose-400 bg-rose-400/10 text-rose-200") : "border-[#2d2d30] hover:border-[#10a37f]"}`}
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
          <Link href="/networking" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white"><span aria-hidden="true">←</span> Back to Networking</Link>
          <div className="text-center md:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-[#8e8ea0]">Up next</p>
            <p className="mt-1 text-sm text-[#c5c5d2]">Module 02: The OSI 7-layer model</p>
          </div>
          <Link href="/networking/osi-model" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-6 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Next module <span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </div>
  );
}
