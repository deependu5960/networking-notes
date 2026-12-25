"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

type Block = { title: string; items: string[] };

type ArpType = {
  id: string;
  name: string;
  color: string;
  short: string;
  summary: string[];
  identify: { sourceIp: string; targetIp: string };
  when: string[];
  analogy: string;
  revise: string;
};

const arpTypes: ArpType[] = [
  {
    id: "simple",
    name: "Simple ARP",
    color: "#fb7185",
    short: "Resolve MAC from IP on the local wire",
    summary: [
      "Used to resolve a MAC address through an IP address.",
      "The device broadcasts an ARP request and waits for a unicast reply.",
      "Identify it by source IP and target IP in the ARP payload.",
    ],
    identify: {
      sourceIp: "The asking device’s IP",
      targetIp: "The IP whose MAC you need (host or gateway)",
    },
    when: [
      "Same subnet: target IP in the ARP packet is the final destination host.",
      "Different subnet: target IP in the ARP packet is the default gateway — you still ARP for the gateway’s MAC, not the remote host.",
    ],
    analogy: "You shout a name in one room (broadcast). Only the person with that name answers you directly (unicast reply).",
    revise: "Simple ARP = broadcast ask, unicast answer, to learn a MAC for an IP.",
  },
  {
    id: "proxy",
    name: "Proxy ARP",
    color: "#fbbf24",
    short: "Someone else answers ARP for a remote subnet",
    summary: [
      "An ARP reply is sent on behalf of another device (often a router).",
      "The router pretends to be the destination so the sender puts frames toward the router’s MAC.",
      "Identify it: source IP is the local device; target IP is an address on another subnet.",
    ],
    identify: {
      sourceIp: "The local device’s IP",
      targetIp: "An IP on a different subnet (not on the local LAN)",
    },
    when: [
      "Classic example: a host thinks a remote IP is local and ARPs for it; the router replies with its own MAC.",
      "Used when hosts lack a proper default gateway or in legacy setups.",
    ],
    analogy: "You ask for a colleague in another building. Reception at your floor says “that’s me for mail purposes” and takes the parcel to forward it.",
    revise: "Proxy ARP = router (or proxy) answers ARP for an IP it is not, using its MAC.",
  },
  {
    id: "gratuitous",
    name: "Gratuitous ARP",
    color: "#c084fc",
    short: "Announce or check your own IP",
    summary: [
      "Sent when you configure an IP on a device (and at other times for redundancy).",
      "Used to detect duplicate IP addresses on the LAN.",
      "Helps populate and refresh ARP tables on neighbors.",
      "Identify it: source IP and target IP are the same — both are this device’s IP.",
    ],
    identify: {
      sourceIp: "This device’s IP",
      targetIp: "Same as source IP (this device’s IP)",
    },
    when: [
      "Right after assigning an IP address.",
      "Failover / VIP movement (e.g. another node should update ARP).",
      "Duplicate IP detection: if someone else replies, you know the IP is taken.",
    ],
    analogy: "Moving into an office you announce “I’m 10.1.1.5” to the whole floor. If someone else also claims 10.1.1.5, you know there is a conflict.",
    revise: "Gratuitous ARP = source IP equals target IP; duplicate check + table update.",
  },
];

const arpFacts: Block[] = [
  {
    title: "Core facts",
    items: [
      "ARP = Address Resolution Protocol.",
      "Layer 2 protocol (works with IPv4 only — not used in pure IPv6; Neighbor Discovery replaces it there).",
      "Maps IP address → MAC (hardware) address.",
      "Also used to check duplicate IP addresses (via gratuitous ARP).",
      "ARP request = broadcast. ARP reply = unicast.",
      "Default ARP cache aging time is often about 4 hours (OS-dependent).",
    ],
  },
  {
    title: "When ARP runs",
    items: [
      "Before sending to a neighbor, the host must know the destination MAC.",
      "If the target IP is on another network, ARP targets the default gateway’s IP instead.",
      "Ethernet type for ARP frames: 0x0806.",
    ],
  },
];

const icmpFacts: Block[] = [
  {
    title: "Core facts",
    items: [
      "ICMP = Internet Control Message Protocol.",
      "Layer 3 protocol; IP protocol number 1.",
      "Verifies connectivity and reports errors between source and destination.",
      "Most famous use: ping (Echo Request / Echo Reply).",
      "Primary tool for basic network troubleshooting — not for carrying user data.",
    ],
  },
  {
    title: "Type and Code",
    items: [
      "Type: what kind of ICMP message (e.g. Echo Request = 8, Echo Reply = 0).",
      "Code: extra detail for that type (Echo Request/Reply use Code 0).",
      "Many other types exist (Destination Unreachable, Time Exceeded, etc.).",
    ],
  },
];

const arpPacketRequest = {
  title: "ARP Request",
  arp: {
    senderIp: "10.1.1.1",
    targetIp: "10.1.1.2",
    senderMac: "0A",
    targetMac: "0000.0000.0000 (unknown)",
    opcode: "1 (request)",
  },
  ethernet: {
    src: "0A",
    dst: "FFFF.FFFF.FFFF (broadcast)",
    type: "0x0806 (ARP)",
  },
};

const arpPacketResponse = {
  title: "ARP Response",
  arp: {
    senderIp: "10.1.1.2",
    targetIp: "10.1.1.1",
    senderMac: "0B",
    targetMac: "0A",
    opcode: "2 (reply)",
  },
  ethernet: {
    src: "0B",
    dst: "0A (unicast to requester)",
    type: "0x0806 (ARP)",
  },
};

const icmpEchoRequest = {
  title: "ICMP Echo Request (ping out)",
  icmp: { type: "8", code: "0" },
  ip: { src: "10.1.1.1", dst: "10.1.1.2", proto: "1 (ICMP)", ttl: "128" },
  ethernet: { src: "0A", dst: "0B", type: "0x0800 (IPv4)" },
};

const icmpEchoReply = {
  title: "ICMP Echo Reply (ping back)",
  icmp: { type: "0", code: "0" },
  ip: { src: "10.1.1.2", dst: "10.1.1.1", proto: "1 (ICMP)", ttl: "128" },
  ethernet: { src: "0B", dst: "0A", type: "0x0800 (IPv4)" },
};

const commands = [
  { where: "Windows / Linux PC", cmd: "arp -a", purpose: "Show the local ARP table (IP → MAC mappings)." },
  { where: "Windows / Linux PC", cmd: "arp -d", purpose: "Delete ARP cache entries (often needs target IP on Windows)." },
  { where: "Cisco router", cmd: "show arp", purpose: "Display ARP table on the router (shorthand: sh arp)." },
  { where: "Any host", cmd: "ping 10.1.1.2", purpose: "Send ICMP Echo Request; success means L3 path + reply works." },
  { where: "Linux", cmd: "ip neigh", purpose: "Show neighbor (ARP) table with modern iproute2." },
];

const sections = [
  { id: "overview", label: "Overview" },
  { id: "arp", label: "ARP" },
  { id: "arp-types", label: "ARP types" },
  { id: "packets", label: "Packets" },
  { id: "icmp", label: "ICMP & ping" },
  { id: "commands", label: "Commands" },
  { id: "troubleshooting", label: "Troubleshooting" },
  { id: "revise", label: "Revision" },
];

const quiz = [
  {
    q: "An ARP request is sent. What is the typical Ethernet destination MAC?",
    options: ["Unicast to the target host", "Broadcast FFFF.FFFF.FFFF", "Multicast"],
    answer: 1,
    why: "ARP requests are broadcast on the local segment so the owner of the target IP can reply.",
  },
  {
    q: "Source IP 192.168.1.10 and target IP 192.168.1.10 in ARP. What type is this?",
    options: ["Simple ARP", "Proxy ARP", "Gratuitous ARP"],
    answer: 2,
    why: "When source and target IP are the same, it is gratuitous ARP (announce / duplicate check).",
  },
  {
    q: "Ping succeeds. Which protocol carries the Echo Request inside the IP packet?",
    options: ["ARP (protocol 0x0806)", "ICMP (protocol 1)", "TCP (protocol 6)"],
    answer: 1,
    why: "Ping uses ICMP Echo Request (Type 8, Code 0). IP protocol field is 1 for ICMP.",
  },
  {
    q: "Your PC pings a host on another subnet. Which IP do you ARP for first?",
    options: ["The remote host’s IP", "The default gateway’s IP", "8.8.8.8"],
    answer: 1,
    why: "Off-subnet traffic goes to the gateway; Layer 2 needs the gateway’s MAC.",
  },
];

/* ------------------------------------------------------------------ */
/* SMALL COMPONENTS                                                    */
/* ------------------------------------------------------------------ */

function SectionHeading({ eyebrow, title, description, compact = false }: { eyebrow: string; title: string; description: string; compact?: boolean }) {
  if (compact) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#10a37f]" />
          <h2 className="text-xl font-bold tracking-tight text-[#ececf1] md:text-2xl">{title}</h2>
        </div>
        <p className="text-sm text-[#8e8ea0]">{description}</p>
      </div>
    );
  }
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

function BlockList({ block, color }: { block: Block; color: string }) {
  return (
    <div className="rounded-xl bg-[#121113] p-4">
      <h4 className="text-sm font-bold" style={{ color }}>{block.title}</h4>
      <ul className="mt-2 space-y-1.5 text-sm leading-6 text-[#c5c5d2]">
        {block.items.map((it) => (
          <li key={it} className="flex gap-2">
            <span aria-hidden="true" style={{ color }}>▸</span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ArpFlowDiagram({ mode }: { mode: "request" | "reply" }) {
  const uid = useId().replace(/:/g, "");
  const bcCap = `arp-bc-${uid}`;
  const ucCap = `arp-uc-${uid}`;
  const isReq = mode === "request";
  const hostAx = 72;
  const hostBx = 368;
  const midX = (hostAx + hostBx) / 2;
  const msgY = 118;

  return (
    <svg viewBox="0 0 440 252" role="img" aria-label={isReq ? "ARP request broadcast" : "ARP unicast reply"} className="h-auto w-full">
      <defs>
        <marker id={bcCap} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0,1 L8,5 L0,9" fill="none" stroke="#fb7185" strokeWidth="2" />
        </marker>
        <marker id={ucCap} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0,1 L8,5 L0,9" fill="none" stroke="#10a37f" strokeWidth="2" />
        </marker>
      </defs>

      <text x={hostAx} y="24" fill="#ececf1" fontSize="12" fontWeight="700" textAnchor="middle">Host A</text>
      <text x={hostBx} y="24" fill="#ececf1" fontSize="12" fontWeight="700" textAnchor="middle">Host B</text>
      <text x={midX} y="24" fill="#8e8ea0" fontSize="10" textAnchor="middle">LAN segment</text>
      <text x={hostAx} y="38" fill="#a1a1aa" fontSize="9" textAnchor="middle">10.1.1.1 · MAC 0A</text>
      <text x={hostBx} y="38" fill="#a1a1aa" fontSize="9" textAnchor="middle">10.1.1.2 · MAC 0B</text>

      <path d={`M${hostAx} 48 V228`} stroke="#3e3f4b" strokeWidth="2" />
      <path d={`M${hostBx} 48 V228`} stroke="#3e3f4b" strokeWidth="2" />
      <path d={`M${hostAx} 48 H${hostBx}`} stroke="#3e3f4b" strokeWidth="1" strokeDasharray="4 6" strokeOpacity="0.45" />

      {isReq ? (
        <>
          {/* Label band — above the arrow, never on the path */}
          <rect x="108" y="58" width="224" height="28" rx="8" fill="#121113" stroke="#fb7185" strokeOpacity="0.5" />
          <text x={midX} y="76" fill="#fb7185" fontSize="11" fontWeight="800" textAnchor="middle">ARP Request · broadcast</text>

          {/* Single horizontal broadcast on the wire (not a curved arc) */}
          <path
            d={`M${hostAx + 4} ${msgY} H${hostBx - 4}`}
            stroke="#fb7185"
            strokeWidth="2.5"
            strokeDasharray="8 5"
            fill="none"
            markerEnd={`url(#${bcCap})`}
          />
          <circle cx={hostAx} cy={msgY} r="5" fill="#fb7185" fillOpacity="0.35" stroke="#fb7185" strokeWidth="2" />
          <circle cx={hostBx} cy={msgY} r="5" fill="#fb7185" fillOpacity="0.2" stroke="#fb7185" strokeWidth="1.5" strokeDasharray="2 2" />

          <text x={midX} y={msgY - 14} fill="#8e8ea0" fontSize="9" textAnchor="middle">every host on the LAN hears this frame</text>
          <text x={midX} y={msgY + 22} fill="#a1a1aa" fontSize="10" textAnchor="middle">“Who has 10.1.1.2? Tell 10.1.1.1”</text>

          <rect x="96" y="158" width="248" height="40" rx="10" fill="#fb718512" stroke="#fb7185" strokeOpacity="0.65" />
          <text x={midX} y="178" fill="#ececf1" fontSize="10" fontWeight="600" textAnchor="middle">Ethernet destination</text>
          <text x={midX} y="192" fill="#fb7185" fontSize="10.5" fontWeight="700" textAnchor="middle" fontFamily="ui-monospace, monospace">FFFF.FFFF.FFFF</text>
        </>
      ) : (
        <>
          <rect x="118" y="58" width="204" height="28" rx="8" fill="#121113" stroke="#10a37f" strokeOpacity="0.5" />
          <text x={midX} y="76" fill="#10a37f" fontSize="11" fontWeight="800" textAnchor="middle">ARP Reply · unicast</text>

          <path
            d={`M${hostBx - 4} ${msgY} H${hostAx + 4}`}
            stroke="#10a37f"
            strokeWidth="2.5"
            fill="none"
            markerEnd={`url(#${ucCap})`}
          />
          <text x={midX} y={msgY + 22} fill="#a1a1aa" fontSize="10" textAnchor="middle">“10.1.1.2 is at MAC 0B” — only Host A receives it</text>

          <rect x="118" y="158" width="204" height="40" rx="10" fill="#10a37f12" stroke="#10a37f" strokeOpacity="0.65" />
          <text x={midX} y="178" fill="#ececf1" fontSize="10" fontWeight="600" textAnchor="middle">Ethernet destination</text>
          <text x={midX} y="192" fill="#10a37f" fontSize="10.5" fontWeight="700" textAnchor="middle" fontFamily="ui-monospace, monospace">Host A MAC (0A)</text>
        </>
      )}
    </svg>
  );
}

function PingFlowDiagram() {
  const rows = [
    { y: 55, label: "Echo Request", sub: "ICMP Type 8, Code 0", dir: 1, color: "#fbbf24" },
    { y: 130, label: "Echo Reply", sub: "ICMP Type 0, Code 0", dir: -1, color: "#34d399" },
  ];
  return (
    <svg viewBox="0 0 360 200" role="img" aria-label="ICMP echo request and reply" className="h-auto w-full">
      <defs>
        <marker id="arrIcmp" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#fbbf24" /></marker>
      </defs>
      <text x="50" y="24" fill="#ececf1" fontSize="13" fontWeight="700" textAnchor="middle">10.1.1.1</text>
      <text x="310" y="24" fill="#ececf1" fontSize="13" fontWeight="700" textAnchor="middle">10.1.1.2</text>
      <path d="M50 38 V180" stroke="#3e3f4b" strokeWidth="2" />
      <path d="M310 38 V180" stroke="#3e3f4b" strokeWidth="2" />
      {rows.map((r) => (
        <g key={r.label}>
          <path
            d={r.dir === 1 ? `M52 ${r.y} L306 ${r.y + 20}` : `M308 ${r.y} L54 ${r.y + 20}`}
            stroke={r.color}
            strokeWidth="2"
            markerEnd="url(#arrIcmp)"
          />
          <text x="180" y={r.y - 6} fill={r.color} fontSize="12" fontWeight="800" textAnchor="middle">{r.label}</text>
          <text x="180" y={r.y + 38} fill="#a1a1aa" fontSize="10" textAnchor="middle">{r.sub}</text>
        </g>
      ))}
    </svg>
  );
}

function PacketCard({
  title,
  layers,
  accent,
}: {
  title: string;
  layers: { label: string; lines: string[] }[];
  accent: string;
}) {
  return (
    <div className="rounded-xl border border-[#3e3f4b] bg-[#121113] p-4">
      <h4 className="text-sm font-bold" style={{ color: accent }}>{title}</h4>
      <div className="mt-3 space-y-3">
        {layers.map((layer) => (
          <div key={layer.label}>
            <p className="text-xs font-bold uppercase tracking-wider text-[#8e8ea0]">{layer.label}</p>
            <ul className="mt-1 space-y-0.5 font-mono text-xs leading-5 text-[#c5c5d2]">
              {layer.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* PAGE                                                                */
/* ------------------------------------------------------------------ */

const STICKY_NAV = true;

export default function ArpIcmpPage() {
  const [activeSection, setActiveSection] = useState("overview");
  const [activeArpType, setActiveArpType] = useState(arpTypes[0].id);
  const [packetTab, setPacketTab] = useState<"arp-req" | "arp-res" | "icmp-req" | "icmp-res">("arp-req");
  const navRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [cmdSearch, setCmdSearch] = useState("");

  const arpType = arpTypes.find((t) => t.id === activeArpType) ?? arpTypes[0];

  const filteredCommands = useMemo(() => {
    const q = cmdSearch.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.where} ${c.cmd} ${c.purpose}`.toLowerCase().includes(q));
  }, [cmdSearch]);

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

  const selectArpType = (id: string) => {
    setActiveArpType(id);
    bodyRef.current?.scrollTo({ top: 0 });
    if (window.matchMedia("(max-width: 1279px)").matches) {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const goToSection = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="text-[#ececf1] selection:bg-[#10a37f]/30">
      <style>{`
        .arp-scroll { scrollbar-width: thin; scrollbar-color: #10a37f #121113; scroll-behavior: smooth; }
        .arp-scroll::-webkit-scrollbar { width: 10px; height: 10px; }
        .arp-scroll::-webkit-scrollbar-track { background: #121113; border-radius: 9999px; margin: 6px 0; }
        .arp-scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg, #19c37d, #10a37f); border-radius: 9999px; border: 2px solid #121113; }
        .arp-scroll::-webkit-scrollbar-thumb:hover { background: #34d399; }
      `}</style>
      <div className="mx-auto max-w-6xl pb-16">
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-sm text-[#8e8ea0]">
          <Link href="/networking" className="transition hover:text-[#10a37f]">Networking</Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#c5c5d2]">ARP & ICMP</span>
        </nav>

        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Module 05</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">Host discovery & diagnostics</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">ARP & ICMP</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              Learn how IPv4 finds MAC addresses on the LAN, how ARP requests and replies differ, and how ICMP and ping prove reachability at Layer 3.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={() => goToSection("arp-types")} className="rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">
                Explore ARP types <span aria-hidden="true">→</span>
              </button>
              <button type="button" onClick={() => goToSection("revise")} className="rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#ececf1] transition hover:border-[#10a37f]">
                Jump to revision
              </button>
            </div>
          </div>
        </header>

        <div ref={sentinelRef} className="mt-7 h-0" aria-hidden="true" />
        <div ref={navRef} className={`${STICKY_NAV ? "sticky top-0 z-30" : ""} -mx-8 border-b border-[#2d2d30] bg-[#171717] px-8 py-3`}>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToSection(s.id)}
                aria-current={activeSection === s.id ? "true" : undefined}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${activeSection === s.id ? "bg-[#4ade80] text-zinc-950" : "border-2 border-[#2d2d30] bg-[#171717] text-[#c5c5d2] hover:border-[#10a37f] hover:text-white"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <section id="overview" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="01 · Core idea" title="Host discovery on the wire" description="ARP answers “what MAC belongs to this IP?” on the local segment. ICMP answers “can this IP be reached?” across the network." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-[#fb7185]/30">
              <h3 className="text-lg font-bold text-[#fb7185]">ARP · Layer 2</h3>
              <p className="mt-2 text-sm leading-7 text-[#c5c5d2]">Address Resolution Protocol. IPv4-only. Broadcast request, unicast reply. Builds the ARP table on PCs and routers.</p>
            </Card>
            <Card className="border-[#fbbf24]/30">
              <h3 className="text-lg font-bold text-amber-300">ICMP · Layer 3</h3>
              <p className="mt-2 text-sm leading-7 text-[#c5c5d2]">Internet Control Message Protocol. IP protocol number 1. Ping uses Echo Request (Type 8) and Echo Reply (Type 0).</p>
            </Card>
          </div>
          <Card className="mt-4 border-[#10a37f]/30 bg-[#10a37f]/5">
            <h3 className="font-bold text-[#10a37f]">How they work together</h3>
            <ol className="mt-3 space-y-2 text-sm leading-7 text-[#c5c5d2]">
              <li>1. You ping 10.1.1.2 — ICMP is encapsulated in IP (needs L3).</li>
              <li>2. If 10.1.1.2 is on your subnet, ARP resolves its MAC first.</li>
              <li>3. Ethernet frame carries IP → ICMP echo to 10.1.1.2.</li>
              <li>4. Reply comes back as ICMP Echo Reply (Type 0, Code 0).</li>
            </ol>
          </Card>
        </section>

        <section id="arp" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="02 · ARP" title="What is ARP?" description="When two devices on IPv4 need to talk on the same broadcast domain, they must map IP to MAC. ARP does that job." />
          <div className="grid gap-4 lg:grid-cols-2">
            {arpFacts.map((b) => (
              <BlockList key={b.title} block={b} color="#fb7185" />
            ))}
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Card>
              <ArpFlowDiagram mode="request" />
            </Card>
            <Card>
              <ArpFlowDiagram mode="reply" />
            </Card>
          </div>
          <Card className="mt-4">
            <h3 className="text-lg font-bold text-[#ececf1]">Same network vs different network</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
                <p className="font-bold text-[#fb7185]">Same subnet</p>
                <p className="mt-1">Target IP in the ARP packet is the <span className="text-[#ececf1]">final host</span> you want to reach.</p>
              </div>
              <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
                <p className="font-bold text-amber-300">Different subnet</p>
                <p className="mt-1">Target IP in the ARP packet is your <span className="text-[#ececf1]">default gateway</span>, not the remote host.</p>
              </div>
            </div>
          </Card>
        </section>

        <section id="arp-types" className="scroll-mt-20 py-6">
          <SectionHeading compact eyebrow="03 · ARP types" title="Simple, Proxy, and Gratuitous ARP" description="Tell them apart using source IP and target IP in the ARP payload." />

          <div className="sticky top-[4.5rem] z-20 mb-4 flex gap-2 overflow-x-auto rounded-xl border border-[#2d2d30] bg-[#171717]/95 p-2 backdrop-blur xl:hidden">
            {arpTypes.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectArpType(t.id)}
                aria-pressed={activeArpType === t.id}
                className="shrink-0 rounded-xl border-2 px-3 py-2 text-sm font-bold transition"
                style={{
                  borderColor: activeArpType === t.id ? t.color : "#3e3f4b",
                  backgroundColor: activeArpType === t.id ? `${t.color}22` : "transparent",
                  color: activeArpType === t.id ? t.color : "#c5c5d2",
                }}
              >
                {t.name}
              </button>
            ))}
          </div>

          <div className="grid gap-5 xl:h-[calc(100vh-13rem)] xl:min-h-[480px] xl:grid-cols-[280px_minmax(0,1fr)]">
            <div className="hidden space-y-2 xl:block">
              {arpTypes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectArpType(t.id)}
                  aria-pressed={activeArpType === t.id}
                  className="w-full rounded-2xl border-2 p-4 text-left transition"
                  style={{
                    borderColor: activeArpType === t.id ? t.color : "#2d2d30",
                    backgroundColor: activeArpType === t.id ? `${t.color}18` : "#202123",
                  }}
                >
                  <p className="text-sm font-bold" style={{ color: t.color }}>{t.name}</p>
                  <p className="mt-1 text-xs text-[#a1a1aa]">{t.short}</p>
                </button>
              ))}
            </div>

            <div ref={panelRef} className="flex min-h-0 flex-col rounded-2xl border-2 bg-[#202123]" style={{ borderColor: `${arpType.color}88` }} aria-live="polite">
              <div className="shrink-0 border-b border-[#2d2d30] p-5 md:px-7">
                <p className="text-sm font-bold uppercase tracking-widest" style={{ color: arpType.color }}>ARP type</p>
                <h3 className="mt-1 text-2xl font-bold md:text-3xl">{arpType.name}</h3>
                <p className="mt-1 text-[#a1a1aa]">{arpType.short}</p>
              </div>
              <div ref={bodyRef} className="min-h-0 flex-1 space-y-6 p-5 md:px-7 md:py-6 xl:overflow-y-auto arp-scroll">
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: arpType.color }}>1.</span> What it does</h4>
                  <ul className="mt-3 space-y-2 text-[#c5c5d2]">
                    {arpType.summary.map((s) => (
                      <li key={s} className="flex gap-3 leading-7"><span style={{ color: arpType.color }} aria-hidden="true">▸</span>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-[#121113] p-4">
                  <h4 className="text-sm font-bold text-[#ececf1]">How to identify (Source IP vs Target IP)</h4>
                  <p className="mt-2 text-sm text-[#a1a1aa]"><span className="font-semibold text-[#ececf1]">Source IP:</span> {arpType.identify.sourceIp}</p>
                  <p className="mt-1 text-sm text-[#a1a1aa]"><span className="font-semibold text-[#ececf1]">Target IP:</span> {arpType.identify.targetIp}</p>
                </div>
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: arpType.color }}>2.</span> When you see it</h4>
                  <ul className="mt-3 space-y-2 text-sm leading-7 text-[#c5c5d2]">
                    {arpType.when.map((w) => (
                      <li key={w} className="flex gap-2"><span style={{ color: arpType.color }}>•</span>{w}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: arpType.color }}>3.</span> Think of it like this</h4>
                  <p className="mt-3 rounded-xl bg-[#121113] p-5 leading-7 text-[#ececf1]">{arpType.analogy}</p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#2d2d30] px-5 py-3 md:px-7">
                <p className="text-sm font-bold text-[#10a37f]">Remember: <span className="font-semibold text-[#ececf1]">{arpType.revise}</span></p>
              </div>
            </div>
          </div>
        </section>

        <section id="packets" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="04 · Packet walkthrough" title="ARP and ICMP on the wire" description="Field values from your lab notes — Ethernet type, ARP opcode, and ICMP type/code." />
          <div className="mb-4 flex flex-wrap gap-2">
            {(
              [
                ["arp-req", "ARP Request"],
                ["arp-res", "ARP Response"],
                ["icmp-req", "ICMP Echo Request"],
                ["icmp-res", "ICMP Echo Reply"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPacketTab(id)}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition ${packetTab === id ? "bg-[#10a37f] text-zinc-950" : "border-2 border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {packetTab === "arp-req" && (
              <>
                <PacketCard
                  title={arpPacketRequest.title}
                  accent="#fb7185"
                  layers={[
                    { label: "ARP", lines: [`S IP = ${arpPacketRequest.arp.senderIp}`, `T IP = ${arpPacketRequest.arp.targetIp}`, `S Mac = ${arpPacketRequest.arp.senderMac}`, `T Mac = ${arpPacketRequest.arp.targetMac}`, `OP Code = ${arpPacketRequest.arp.opcode}`] },
                    { label: "L2 Ethernet header", lines: [`S Mac = ${arpPacketRequest.ethernet.src}`, `D Mac = ${arpPacketRequest.ethernet.dst}`, `Type = ${arpPacketRequest.ethernet.type}`] },
                  ]}
                />
                <Card><ArpFlowDiagram mode="request" /></Card>
              </>
            )}
            {packetTab === "arp-res" && (
              <>
                <PacketCard
                  title={arpPacketResponse.title}
                  accent="#10a37f"
                  layers={[
                    { label: "ARP", lines: [`S IP = ${arpPacketResponse.arp.senderIp}`, `T IP = ${arpPacketResponse.arp.targetIp}`, `S Mac = ${arpPacketResponse.arp.senderMac}`, `T Mac = ${arpPacketResponse.arp.targetMac}`, `OP Code = ${arpPacketResponse.arp.opcode}`] },
                    { label: "L2 Ethernet header", lines: [`S Mac = ${arpPacketResponse.ethernet.src}`, `D Mac = ${arpPacketResponse.ethernet.dst}`, `Type = ${arpPacketResponse.ethernet.type}`] },
                  ]}
                />
                <Card><ArpFlowDiagram mode="reply" /></Card>
              </>
            )}
            {packetTab === "icmp-req" && (
              <>
                <PacketCard
                  title={icmpEchoRequest.title}
                  accent="#fbbf24"
                  layers={[
                    { label: "L3 ICMP", lines: [`Type = ${icmpEchoRequest.icmp.type}`, `Code = ${icmpEchoRequest.icmp.code}`] },
                    { label: "L3 IP header", lines: [`S IP = ${icmpEchoRequest.ip.src}`, `D IP = ${icmpEchoRequest.ip.dst}`, `Pro = ${icmpEchoRequest.ip.proto}`, `TTL = ${icmpEchoRequest.ip.ttl}`] },
                    { label: "L2 Ethernet header", lines: [`S Mac = ${icmpEchoRequest.ethernet.src}`, `D Mac = ${icmpEchoRequest.ethernet.dst}`, `Type Field = ${icmpEchoRequest.ethernet.type}`] },
                  ]}
                />
                <Card><PingFlowDiagram /></Card>
              </>
            )}
            {packetTab === "icmp-res" && (
              <>
                <PacketCard
                  title={icmpEchoReply.title}
                  accent="#34d399"
                  layers={[
                    { label: "L3 ICMP", lines: [`Type = ${icmpEchoReply.icmp.type}`, `Code = ${icmpEchoReply.icmp.code}`] },
                    { label: "L3 IP header", lines: [`S IP = ${icmpEchoReply.ip.src}`, `D IP = ${icmpEchoReply.ip.dst}`, `Pro = ${icmpEchoReply.ip.proto}`, `TTL = ${icmpEchoReply.ip.ttl}`] },
                    { label: "L2 Ethernet header", lines: [`S Mac = ${icmpEchoReply.ethernet.src}`, `D Mac = ${icmpEchoReply.ethernet.dst}`, `Type Field = ${icmpEchoReply.ethernet.type}`] },
                  ]}
                />
                <Card><PingFlowDiagram /></Card>
              </>
            )}
          </div>
        </section>

        <section id="icmp" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="05 · ICMP" title="Internet Control Message Protocol" description="ICMP does not carry application data. It reports reachability and errors — ping is the everyday example." />
          <div className="grid gap-4 lg:grid-cols-2">
            {icmpFacts.map((b) => (
              <BlockList key={b.title} block={b} color="#fbbf24" />
            ))}
          </div>
          <Card className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[400px] border-collapse text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-[#8e8ea0]">
                <tr>
                  <th className="px-3 py-3">Message</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Code</th>
                </tr>
              </thead>
              <tbody className="text-[#c5c5d2]">
                <tr className="border-t border-[#2d2d30]">
                  <td className="px-3 py-3 font-semibold text-[#ececf1]">Echo Request (ping out)</td>
                  <td className="px-3 py-3 font-mono text-amber-300">8</td>
                  <td className="px-3 py-3 font-mono">0</td>
                </tr>
                <tr className="border-t border-[#2d2d30]">
                  <td className="px-3 py-3 font-semibold text-[#ececf1]">Echo Reply (ping back)</td>
                  <td className="px-3 py-3 font-mono text-emerald-300">0</td>
                  <td className="px-3 py-3 font-mono">0</td>
                </tr>
              </tbody>
            </table>
          </Card>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Card><PingFlowDiagram /></Card>
            <Card>
              <h3 className="text-lg font-bold">What ping proves (and what it does not)</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li>• Proves ICMP can reach the target and return (L3 path + host responding).</li>
                <li>• Does not prove a web server on port 443 is working — that is Layer 4+.</li>
                <li>• Firewalls often block ICMP even when TCP services are up.</li>
                <li>• TTL in replies (e.g. 128) can hint at the OS, same as in your notes.</li>
              </ul>
            </Card>
          </div>
        </section>

        <section id="commands" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="06 · CLI" title="Check and manage ARP" description="Commands from your notes for PC and Cisco router." />
          <Card>
            <label className="relative block">
              <span className="sr-only">Search commands</span>
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8e8ea0]" aria-hidden="true">⌕</span>
              <input
                value={cmdSearch}
                onChange={(e) => setCmdSearch(e.target.value)}
                placeholder="Search arp, ping, show arp…"
                className="w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] py-3 pl-11 pr-4 text-sm text-[#ececf1] outline-none transition placeholder:text-[#71717a] focus:border-[#10a37f]"
              />
            </label>
            <div className="mt-5 overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                  <tr>
                    <th className="px-4 py-4">Where</th>
                    <th className="px-4 py-4">Command</th>
                    <th className="px-4 py-4">Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCommands.map((c) => (
                    <tr key={`${c.where}-${c.cmd}`} className="border-t border-[#2d2d30] align-top hover:bg-white/[0.02]">
                      <td className="px-4 py-3 text-[#a1a1aa]">{c.where}</td>
                      <td className="px-4 py-3"><Cmd>{c.cmd}</Cmd></td>
                      <td className="max-w-sm px-4 py-3 leading-6 text-[#c5c5d2]">{c.purpose}</td>
                    </tr>
                  ))}
                  {filteredCommands.length === 0 && (
                    <tr><td colSpan={3} className="px-4 py-10 text-center text-[#8e8ea0]">No match.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        <section id="troubleshooting" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="07 · Apply" title="Troubleshoot with ARP and ICMP" description="Start local: ARP and link. Then ICMP for reachability." />
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {[
              { step: "1", title: "No ARP entry?", tip: "Run arp -a. Missing MAC for a local IP → ARP failed or wrong VLAN/subnet.", cmds: ["arp -a", "ip neigh"] },
              { step: "2", title: "ARP incomplete?", tip: "Gateway or host not replying — down host, ACL, or wrong IP.", cmds: ["ping 10.1.1.2", "arp -a"] },
              { step: "3", title: "Duplicate IP?", tip: "Watch for gratuitous ARP or flaky connectivity after assigning an address.", cmds: ["arp -a"] },
              { step: "4", title: "Ping fails locally", tip: "Fix L2/L3 first: mask, gateway, same subnet, switch port.", cmds: ["ping gateway", "arp -d"] },
              { step: "5", title: "Ping fails remote", tip: "Ping gateway, then remote. Traceroute uses ICMP Time Exceeded.", cmds: ["ping 8.8.8.8", "traceroute"] },
              { step: "6", title: "Proxy ARP surprise", tip: "Host ARPs for remote IP but gets router MAC — check default gateway config.", cmds: ["show arp"] },
            ].map((s) => (
              <Card key={s.step}>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#10a37f] text-xs font-black text-zinc-950">{s.step}</span>
                <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#a1a1aa]">{s.tip}</p>
                <div className="mt-3 flex flex-wrap gap-2">{s.cmds.map((c) => <Cmd key={c}>{c}</Cmd>)}</div>
              </Card>
            ))}
          </div>
          <Card className="mt-5">
            <h3 className="text-xl font-bold">Symptom → tool</h3>
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                  <tr><th className="px-4 py-3">Symptom</th><th className="px-4 py-3">Check</th></tr>
                </thead>
                <tbody className="text-[#c5c5d2]">
                  {[
                    ["Can ping IP but not by name", "DNS (L7), not ARP/ICMP"],
                    ["Works until you change IP", "Gratuitous ARP / duplicate IP"],
                    ["Only remote sites fail", "Gateway ARP, default route"],
                    ["Request timed out", "ICMP blocked or no route — not always “host down”"],
                    ["Destination host unreachable", "Often ICMP from router — no ARP or no route"],
                  ].map(([a, b]) => (
                    <tr key={a} className="border-t border-[#2d2d30]"><td className="px-4 py-3">{a}</td><td className="px-4 py-3 font-semibold text-[#10a37f]">{b}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        <section id="revise" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="08 · Revise" title="Cheat sheet and quiz" description="Exam-style facts from Module 05." />
          <div className="overflow-x-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                <tr><th className="px-4 py-4">Topic</th><th className="px-4 py-4">Layer</th><th className="px-4 py-4">Key point</th></tr>
              </thead>
              <tbody className="text-[#c5c5d2]">
                <tr className="border-t border-[#2d2d30]"><td className="px-4 py-3 font-bold text-[#fb7185]">ARP</td><td className="px-4 py-3">L2</td><td className="px-4 py-3">Broadcast request, unicast reply · IPv4 · Eth type 0x0806 · ~4h cache</td></tr>
                <tr className="border-t border-[#2d2d30]"><td className="px-4 py-3">Simple ARP</td><td className="px-4 py-3">—</td><td className="px-4 py-3">Resolve MAC; target = host or gateway IP</td></tr>
                <tr className="border-t border-[#2d2d30]"><td className="px-4 py-3">Proxy ARP</td><td className="px-4 py-3">—</td><td className="px-4 py-3">Reply for another subnet’s IP</td></tr>
                <tr className="border-t border-[#2d2d30]"><td className="px-4 py-3">Gratuitous ARP</td><td className="px-4 py-3">—</td><td className="px-4 py-3">Source IP = Target IP · duplicate check</td></tr>
                <tr className="border-t border-[#2d2d30]"><td className="px-4 py-3 font-bold text-amber-300">ICMP</td><td className="px-4 py-3">L3</td><td className="px-4 py-3">IP proto 1 · Ping: Type 8/0 Request, Type 0/0 Reply</td></tr>
              </tbody>
            </table>
          </div>

          <Card className="mt-5 md:p-8">
            <h3 className="text-xl font-bold">Quick knowledge check</h3>
            <div className="mt-5 space-y-6">
              {quiz.map((item, qi) => {
                const picked = answers[qi];
                return (
                  <div key={item.q}>
                    <p className="text-sm font-semibold leading-6 text-[#ececf1]">{qi + 1}. {item.q}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.options.map((opt, oi) => {
                        const isPicked = picked === oi;
                        const isRight = oi === item.answer;
                        return (
                          <button
                            key={opt}
                            type="button"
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
          <Link href="/networking/subnetting" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white">
            <span aria-hidden="true">←</span> Back to subnetting
          </Link>
          <div className="text-center md:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-[#8e8ea0]">Up next</p>
            <p className="mt-1 text-sm text-[#c5c5d2]">Routing & switching</p>
          </div>
          <Link href="/networking/routing-switching" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-6 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">
            Next module <span aria-hidden="true">→</span>
          </Link>
        </footer>
      </div>
    </div>
  );
}
