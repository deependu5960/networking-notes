"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

const addressTypes = [
  { name: "Physical address", short: "MAC address", layer: "Layer 2", color: "#fb7185", where: "Which device on this local network?", example: "00:1A:2B:3C:4D:5E" },
  { name: "Logical address", short: "IP address", layer: "Layer 3", color: "#fbbf24", where: "Which device on any network?", example: "192.168.1.10" },
  { name: "Port address", short: "Port number", layer: "Layer 4", color: "#c084fc", where: "Which program on that device?", example: "443 (HTTPS)" },
];

const ipVsMac = [
  ["Type", "Physical address", "Logical address"],
  ["Identifies", "Uniquely identifies the NIC", "Identifies a device on a network"],
  ["Assigned by", "NIC manufacturer", "ISP and network admin (or DHCP)"],
  ["Can it change?", "Permanent, burned into the NIC", "Yes, it can be changed"],
  ["Works at", "Layer 2 (Data Link)", "Layer 3 (Network)"],
  ["Size", "48 bits, in hexadecimal", "32 bits (IPv4) or 128 bits (IPv6)"],
  ["Scope", "Local to the network", "Works across networks"],
];

type Cls = { c: string; range: string; notation: string; mask: string; hosts: string; purpose: string; color: string; boxes: string[] };
const classes: Cls[] = [
  { c: "A", range: "0 – 127", notation: "N.H.H.H", mask: "255.0.0.0 (/8)", hosts: "16,777,214", purpose: "Unicast and broadcast. For very large networks. 0 and 127 are reserved (127 is loopback).", color: "#34d399", boxes: ["N", "H", "H", "H"] },
  { c: "B", range: "128 – 191", notation: "N.N.H.H", mask: "255.255.0.0 (/16)", hosts: "65,534", purpose: "Unicast and broadcast. For medium-sized networks.", color: "#22d3ee", boxes: ["N", "N", "H", "H"] },
  { c: "C", range: "192 – 223", notation: "N.N.N.H", mask: "255.255.255.0 (/24)", hosts: "254", purpose: "Unicast and broadcast. For small networks such as an office or lab.", color: "#c084fc", boxes: ["N", "N", "N", "H"] },
  { c: "D", range: "224 – 239", notation: "Not split into network and host", mask: "None", hosts: "Not applicable", purpose: "Reserved for multicasting: one sender, many chosen receivers.", color: "#fbbf24", boxes: ["—", "—", "—", "—"] },
  { c: "E", range: "240 – 255", notation: "Not split into network and host", mask: "None", hosts: "Not applicable", purpose: "Reserved for research and development (experimental). Not used on normal hosts.", color: "#fb7185", boxes: ["—", "—", "—", "—"] },
];

const privateRanges = [
  ["10.0.0.0 – 10.255.255.255", "/8", "A"],
  ["172.16.0.0 – 172.31.255.255", "/12", "B"],
  ["192.168.0.0 – 192.168.255.255", "/16", "C"],
];

const privVsPub = [
  ["Provided by", "Network admin", "ISP"],
  ["Uniqueness", "Locally unique", "Globally unique"],
  ["Used for", "LAN communication", "WAN communication"],
  ["Registration", "Unregistered", "Registered"],
  ["Routed on the Internet", "No, needs NAT to go out", "Yes"],
];

const maskTerms = [
  { t: "Subnet", d: "A small part of a big network.", c: "#34d399" },
  { t: "Subnet mask", d: "A 32-bit value in dotted decimal that shows which bits of an IP are the network part and which are the host part. You set it along with the IP on every interface (PC, router, firewall).", c: "#22d3ee" },
  { t: "Network bits", d: "Shown as 1 (on) in the mask. They start from the left and mark the network part of the IP.", c: "#10a37f" },
  { t: "Host bits", d: "Shown as 0 (off) in the mask. They start from the right and mark the host part of the IP.", c: "#fbbf24" },
  { t: "Wildcard mask", d: "Also called the inverse mask. It is the reverse of a subnet mask and is used in routing and ACLs. A 0 bit means must match, a 1 bit means ignore. Unlike a subnet mask, it can be discontinuous.", c: "#fb7185" },
];

const v6Types = [
  { name: "Global unicast", prefix: "2000::/3", use: "Public, routable on the Internet.", color: "#34d399" },
  { name: "Unique local", prefix: "FC00::/7", use: "Private, inside an organisation. Not routed on the Internet.", color: "#22d3ee" },
  { name: "Link-local", prefix: "FE80::/10", use: "Works on one link only. Every IPv6 interface gets one automatically.", color: "#c084fc" },
  { name: "Loopback", prefix: "::1/128", use: "The device itself, like 127.0.0.1 in IPv4.", color: "#fbbf24" },
  { name: "Multicast", prefix: "FF00::/8", use: "One-to-many delivery. Replaces broadcast. For example FF02::1 reaches all nodes on the link.", color: "#fb7185" },
];

const cliSteps = [
  { title: "Enable IPv6 routing", lines: [["Router(config)#", "ipv6 unicast-routing"]], note: "Lets the router forward IPv6 packets between interfaces. It is off by default." },
  { title: "Enter the interface", lines: [["Router(config)#", "interface gigabitEthernet 0/0"]], note: "Pick the interface that faces the network." },
  { title: "Set the IPv6 address", lines: [["Router(config-if)#", "ipv6 address 12:1:1:1::1/64"]], note: "The /64 is the prefix length. The first 64 bits are the network part and the last 64 bits identify the host." },
  { title: "Bring the interface up", lines: [["Router(config-if)#", "no shutdown"]], note: "Router interfaces are shut down by default. no shutdown turns it on." },
  { title: "Add a static IPv6 route", lines: [["Router(config-if)#", "exit"], ["Router(config)#", "ipv6 route 30:1:1:1::/64 12:1:1:1::2"]], note: "To reach 30:1:1:1::/64, send packets to the next hop 12:1:1:1::2, which is the neighbouring router on the same link." },
  { title: "Verify", lines: [["Router(config)#", "end"], ["Router#", "show ipv6 interface brief"], ["Router#", "show ipv6 route"], ["Router#", "ping 30:1:1:1::1"]], note: "Check the interface address and state, confirm the route is in the table, then test reachability with ping." },
];

const verifyCmds = [
  { what: "Enable IPv6 routing", cmd: "ipv6 unicast-routing" },
  { what: "Check the IPv6 addresses on interfaces", cmd: "show ipv6 interface brief" },
  { what: "Check the IPv6 routing table", cmd: "show ipv6 route" },
  { what: "Set an IPv6 address", cmd: "ipv6 address 12:1:1:1::1/64" },
  { what: "Add an IPv6 static route", cmd: "ipv6 route 30:1:1:1::/64 12:1:1:1::2" },
  { what: "Test an IPv6 address", cmd: "ping 30:1:1:1::1" },
];

const mistakes = [
  "127.x.x.x is loopback. Class A is written as 0 to 127, but 0 and 127 are not usable for normal hosts.",
  "Class D and Class E addresses are not given to normal hosts.",
  "Classes are the old system. Modern networks use CIDR prefixes, which you will meet in Module 04.",
  "A subnet mask is not an address. It only tells you which bits are network and which are host.",
  "A MAC address is permanent on the NIC, but software can spoof it. Never use it as proof of identity.",
  "IPv6 multicast is FF00::/8. FF02:: is one specific scope inside it.",
  "In IPv6 the :: shortcut can be used only once in an address.",
];

const cheat = [
  ["MAC address", "48 bits, hex, Layer 2, permanent, local to the network"],
  ["IP address", "Logical, Layer 3, can change, works across networks"],
  ["IPv4", "32 bits, 4 octets, dotted decimal"],
  ["Classes", "A 0–127 · B 128–191 · C 192–223 · D 224–239 · E 240–255"],
  ["Private IPv4", "10.0.0.0/8 · 172.16.0.0/12 · 192.168.0.0/16"],
  ["APIPA", "169.254.0.0/16, used when DHCP does not answer"],
  ["Loopback", "127.0.0.1 (IPv4) · ::1 (IPv6)"],
  ["IPv6", "128 bits, 8 blocks of 4 hex digits, colon separated"],
  ["IPv6 ranges", "2000::/3 · FC00::/7 · FE80::/10 · ::1/128 · FF00::/8"],
];

const quiz = [
  { q: "Which address works at Layer 2 and is assigned by the NIC manufacturer?", options: ["IP address", "MAC address", "Port number"], answer: 1, why: "The MAC is the physical address burned into the NIC. It works at Layer 2." },
  { q: "An address starts with 172. Which class is it?", options: ["Class A", "Class B", "Class C"], answer: 1, why: "Class B covers 128 to 191 in the first octet." },
  { q: "Which of these is a private IPv4 address?", options: ["172.32.0.5", "192.169.1.1", "172.20.1.1"], answer: 2, why: "The private 172 range is 172.16.0.0 to 172.31.255.255. 172.20.1.1 is inside it." },
  { q: "A PC shows 169.254.12.7. What most likely happened?", options: ["It got a public IP from the ISP", "DHCP did not answer, so it used APIPA", "It is the loopback address"], answer: 1, why: "169.254.0.0/16 is APIPA, a fallback the OS assigns when it cannot reach a DHCP server." },
  { q: "What is the wildcard mask for the subnet mask 255.255.255.0?", options: ["0.0.0.255", "0.0.255.255", "255.255.255.255"], answer: 0, why: "The wildcard is the inverse: 255 − 255 = 0 for three octets, and 255 − 0 = 255 for the last." },
  { q: "How is an IPv6 address built?", options: ["4 blocks of 8 hex digits", "8 blocks of 4 hex digits", "6 blocks of 4 hex digits"], answer: 1, why: "8 blocks × 4 hex digits × 4 bits = 128 bits." },
];

const sections = [
  { id: "overview", label: "Addresses" },
  { id: "ipv4", label: "IPv4" },
  { id: "masks", label: "Masks" },
  { id: "ipv6", label: "IPv6" },
  { id: "router", label: "Router config" },
  { id: "revise", label: "Revision" },
];

/* ------------------------------------------------------------------ */
/* HELPERS                                                             */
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

function classOf(first: number) {
  if (first <= 127) return "A";
  if (first <= 191) return "B";
  if (first <= 223) return "C";
  if (first <= 239) return "D";
  return "E";
}

function typeOf(o: number[]): { label: string; color: string } {
  if (o[0] === 127) return { label: "Loopback", color: "#fbbf24" };
  if (o[0] === 0) return { label: "Reserved (this network)", color: "#94a3b8" };
  if (o[0] === 169 && o[1] === 254) return { label: "APIPA", color: "#fb7185" };
  if (o[0] === 10 || (o[0] === 172 && o[1] >= 16 && o[1] <= 31) || (o[0] === 192 && o[1] === 168)) return { label: "Private", color: "#34d399" };
  if (o[0] >= 224 && o[0] <= 239) return { label: "Multicast", color: "#c084fc" };
  if (o[0] >= 240) return { label: "Reserved (Class E)", color: "#94a3b8" };
  return { label: "Public", color: "#22d3ee" };
}

function maskOctets(prefix: number): number[] {
  return [0, 1, 2, 3].map((i) => {
    const bits = Math.min(8, Math.max(0, prefix - 8 * i));
    return bits === 0 ? 0 : 256 - 2 ** (8 - bits);
  });
}

function expandV6(input: string): string[] | null {
  const s = input.trim().toLowerCase();
  if (!s || s.includes(":::")) return null;
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const parse = (p: string) => (p === "" ? [] : p.split(":"));
  const head = parse(halves[0]);
  const tail = halves.length === 2 ? parse(halves[1]) : [];
  const all = [...head, ...tail];
  if (!all.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  let groups: string[];
  if (halves.length === 1) {
    if (head.length !== 8) return null;
    groups = head;
  } else {
    const missing = 8 - head.length - tail.length;
    if (missing < 1) return null;
    groups = [...head, ...Array<string>(missing).fill("0"), ...tail];
  }
  return groups.map((g) => g.padStart(4, "0"));
}

function compressV6(groups: string[]): string {
  const short = groups.map((g) => g.replace(/^0+/, "") || "0");
  let bestStart = -1;
  let bestLen = 0;
  let i = 0;
  while (i < 8) {
    if (short[i] === "0") {
      let j = i;
      while (j < 8 && short[j] === "0") j++;
      if (j - i > bestLen) {
        bestStart = i;
        bestLen = j - i;
      }
      i = j;
    } else i++;
  }
  if (bestLen < 2) return short.join(":");
  return `${short.slice(0, bestStart).join(":")}::${short.slice(bestStart + bestLen).join(":")}`;
}

function typeOfV6(g: string[]): string {
  const first = parseInt(g[0], 16);
  if (g.slice(0, 7).every((x) => x === "0000") && g[7] === "0000") return "Unspecified address (::)";
  if (g.slice(0, 7).every((x) => x === "0000") && g[7] === "0001") return "Loopback (::1/128)";
  if ((first & 0xffc0) === 0xfe80) return "Link-local (FE80::/10)";
  if ((first & 0xfe00) === 0xfc00) return "Unique local (FC00::/7)";
  if ((first & 0xe000) === 0x2000) return "Global unicast (2000::/3)";
  if ((first & 0xff00) === 0xff00) return "Multicast (FF00::/8)";
  return "Other or reserved";
}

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

/* ---------- IP and MAC across a router ---------- */

const hops = [
  { id: 1, label: "Hop 1: PC to router", srcMac: "PC-MAC", dstMac: "R1-MAC", note: "The PC sends the frame to its default gateway, so the destination MAC is the router's LAN interface." },
  { id: 2, label: "Hop 2: router to server", srcMac: "R2-MAC", dstMac: "SRV-MAC", note: "The router rebuilds the frame. It uses its own outgoing interface as the source MAC and the server as the destination MAC." },
];

function HopJourney() {
  const [hop, setHop] = useState(1);
  const h = hops.find((x) => x.id === hop) ?? hops[0];
  const nodes = [
    { x: 70, label: "PC", sub: "192.168.1.10" },
    { x: 280, label: "Router", sub: "gateway" },
    { x: 490, label: "Server", sub: "192.168.2.20" },
  ];
  return (
    <Card>
      <h3 className="text-lg font-bold">How IP and MAC work together</h3>
      <p className="mt-2 text-sm leading-6 text-[#a1a1aa]">The IP addresses stay the same from start to end. The MAC addresses change at every hop. Pick a hop.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {hops.map((x) => (
          <button key={x.id} onClick={() => setHop(x.id)} aria-pressed={hop === x.id} className={`rounded-xl border-2 px-4 py-2 text-sm font-bold transition ${hop === x.id ? "border-[#10a37f] bg-[#10a37f]/15 text-[#10a37f]" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>{x.label}</button>
        ))}
      </div>
      <div className="mt-4 rounded-xl bg-[#121113] p-3">
        <svg viewBox="0 0 560 130" role="img" aria-label="A frame travelling from a PC through a router to a server" className="h-auto w-full">
          {[0, 1].map((i) => (
            <line key={i} x1={nodes[i].x + 45} y1="60" x2={nodes[i + 1].x - 45} y2="60" stroke={hop === i + 1 ? "#10a37f" : "#3e3f4b"} strokeWidth={hop === i + 1 ? 4 : 2} strokeDasharray={hop === i + 1 ? undefined : "5 5"} />
          ))}
          {nodes.map((n) => (
            <g key={n.label}>
              <rect x={n.x - 45} y="30" width="90" height="60" rx="12" fill="#202123" stroke="#3e3f4b" strokeWidth="1.5" />
              <text x={n.x} y="58" fill="#ececf1" fontSize="13" fontWeight="800" textAnchor="middle">{n.label}</text>
              <text x={n.x} y="76" fill="#a1a1aa" fontSize="10" textAnchor="middle">{n.sub}</text>
            </g>
          ))}
          <text x="175" y="112" fill="#10a37f" fontSize="10" fontWeight="700" textAnchor="middle">{hop === 1 ? "frame travels here" : ""}</text>
          <text x="385" y="112" fill="#10a37f" fontSize="10" fontWeight="700" textAnchor="middle">{hop === 2 ? "frame travels here" : ""}</text>
        </svg>
      </div>
      <div aria-live="polite" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { k: "Source IP", v: "192.168.1.10", same: true },
          { k: "Destination IP", v: "192.168.2.20", same: true },
          { k: "Source MAC", v: h.srcMac, same: false },
          { k: "Destination MAC", v: h.dstMac, same: false },
        ].map((f) => (
          <div key={f.k} className="rounded-xl border p-3" style={{ borderColor: f.same ? "#fbbf2455" : "#fb718555", backgroundColor: f.same ? "#fbbf2410" : "#fb718510" }}>
            <p className="text-xs font-bold text-[#a1a1aa]">{f.k}</p>
            <p className="mt-1 font-mono text-sm font-bold text-[#ececf1]">{f.v}</p>
            <p className="mt-1 text-xs" style={{ color: f.same ? "#fbbf24" : "#fb7185" }}>{f.same ? "Unchanged" : "Changes each hop"}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm leading-6 text-[#c5c5d2]">{h.note}</p>
    </Card>
  );
}

/* ---------- IPv4 inspector ---------- */

function Inspector() {
  const [ipText, setIpText] = useState("192.168.10.25");
  const [prefix, setPrefix] = useState(24);
  const o = parseV4(ipText);
  const mask = maskOctets(prefix);
  const wild = mask.map((m) => 255 - m);
  const net = o ? o.map((v, i) => v & mask[i]) : null;
  const cls = o ? classOf(o[0]) : null;
  const typ = o ? typeOf(o) : null;
  const classDefault = cls === "A" ? 8 : cls === "B" ? 16 : cls === "C" ? 24 : null;

  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <label className="flex-1">
          <span className="text-sm font-bold text-[#ececf1]">IPv4 address</span>
          <input
            value={ipText}
            onChange={(e) => setIpText(e.target.value)}
            inputMode="decimal"
            spellCheck={false}
            aria-invalid={!o}
            className="mt-2 w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] px-4 py-3 font-mono text-sm text-[#ececf1] outline-none transition placeholder:text-[#71717a] focus:border-[#10a37f]"
            placeholder="192.168.10.25"
          />
        </label>
        <div className="flex-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-[#ececf1]">Prefix length</span>
            <span className="font-mono font-bold text-[#10a37f]">/{prefix}</span>
          </div>
          <input type="range" min={0} max={32} value={prefix} onChange={(e) => setPrefix(Number(e.target.value))} aria-label="Prefix length" className="mt-3 h-2 w-full cursor-pointer accent-[#10a37f]" />
        </div>
        <div className="flex gap-2">
          {[8, 16, 24].map((p) => (
            <button key={p} onClick={() => setPrefix(p)} className={`rounded-lg border-2 px-3 py-2 text-sm font-bold transition ${prefix === p ? "border-[#10a37f] bg-[#10a37f]/15 text-[#10a37f]" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>/{p}</button>
          ))}
          <button disabled={classDefault === null} onClick={() => classDefault !== null && setPrefix(classDefault)} className="rounded-lg border-2 border-[#2d2d30] px-3 py-2 text-sm font-semibold text-[#c5c5d2] transition enabled:hover:border-[#10a37f] disabled:opacity-30">Class default</button>
        </div>
      </div>

      {!o ? (
        <p role="alert" className="mt-5 rounded-xl bg-rose-400/10 p-4 text-sm leading-6 text-rose-200">
          That is not a valid IPv4 address. Use four numbers from 0 to 255 separated by dots, for example 10.1.2.3.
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
                      const isNet = i * 8 + j < prefix;
                      return (
                        <span key={j} className="flex h-8 w-6 items-center justify-center rounded font-mono text-xs font-bold" style={{ backgroundColor: isNet ? "#10a37f33" : "#fbbf2426", color: isNet ? "#34d399" : "#fbbf24" }}>{b}</span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#a1a1aa]">
              <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#10a37f]/60" />Network bits ({prefix})</span>
              <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#fbbf24]/50" />Host bits ({32 - prefix})</span>
            </div>
          </div>

          <div aria-live="polite" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Class</p><p className="mt-1 text-lg font-black text-[#ececf1]">Class {cls}</p></div>
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Type</p><p className="mt-1 text-lg font-black" style={{ color: typ?.color }}>{typ?.label}</p></div>
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Subnet mask</p><p className="mt-1 font-mono text-sm font-bold text-[#ececf1]">{mask.join(".")}</p></div>
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Wildcard mask</p><p className="mt-1 font-mono text-sm font-bold text-[#ececf1]">{wild.join(".")}</p></div>
            <div className="rounded-xl bg-[#121113] p-4 sm:col-span-2"><p className="text-xs font-bold text-[#8e8ea0]">Network address (IP AND mask)</p><p className="mt-1 font-mono text-sm font-bold text-[#ececf1]">{net?.join(".")}/{prefix}</p></div>
            <div className="rounded-xl bg-[#121113] p-4 sm:col-span-2"><p className="text-xs font-bold text-[#8e8ea0]">Bits</p><p className="mt-1 text-sm text-[#ececf1]">{prefix} network bits · {32 - prefix} host bits</p></div>
          </div>
          <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">Wildcard: a 0 bit must match and a 1 bit is ignored. You will use it in routing and ACLs.</p>
        </>
      )}
    </Card>
  );
}

/* ---------- IPv6 tool ---------- */

function V6Tool() {
  const [text, setText] = useState("2001:0db8:0000:0000:0000:ff00:0042:8329");
  const groups = expandV6(text);
  return (
    <Card className="p-4 md:p-6">
      <label>
        <span className="text-sm font-bold text-[#ececf1]">IPv6 address (full or shortened)</span>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          aria-invalid={!groups}
          className="mt-2 w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] px-4 py-3 font-mono text-sm text-[#ececf1] outline-none transition placeholder:text-[#71717a] focus:border-[#10a37f]"
          placeholder="fe80::1"
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        {["::1", "fe80::1", "2001:db8::1", "fc00::10", "ff02::1"].map((ex) => (
          <button key={ex} onClick={() => setText(ex)} className="rounded-lg border border-[#3e3f4b] bg-[#121113] px-2.5 py-1 font-mono text-xs text-[#c5c5d2] transition hover:border-[#10a37f]">{ex}</button>
        ))}
      </div>
      {!groups ? (
        <p role="alert" className="mt-5 rounded-xl bg-rose-400/10 p-4 text-sm leading-6 text-rose-200">
          That is not a valid IPv6 address. Use up to 8 blocks of 1 to 4 hex digits separated by colons, and use :: only once.
        </p>
      ) : (
        <div aria-live="polite" className="mt-5 space-y-4">
          <div className="rounded-xl bg-[#121113] p-4">
            <p className="text-xs font-bold text-[#8e8ea0]">Expanded: 8 blocks × 16 bits = 128 bits</p>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
              {groups.map((g, i) => (
                <div key={i} className="rounded-lg border border-[#3e3f4b] bg-[#202123] py-2 text-center">
                  <p className="font-mono text-sm font-bold text-[#ececf1]">{g}</p>
                  <p className="text-[10px] text-[#8e8ea0]">block {i + 1}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Shortest form</p><p className="mt-1 break-all font-mono text-sm font-bold text-[#10a37f]">{compressV6(groups)}</p></div>
            <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Address type</p><p className="mt-1 text-sm font-bold text-[#ececf1]">{typeOfV6(groups)}</p></div>
          </div>
        </div>
      )}
      <div className="mt-4 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
        <span className="font-bold text-[#10a37f]">Two shortening rules:</span> drop the leading zeros in each block, then replace one run of all-zero blocks with ::. You can do the second step only once, otherwise the address would be ambiguous.
      </div>
    </Card>
  );
}

/* ---------- Router CLI stepper ---------- */

function CliStepper() {
  const [idx, setIdx] = useState(0);
  const step = cliSteps[idx];
  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        {cliSteps.map((s, i) => (
          <button key={s.title} onClick={() => setIdx(i)} aria-label={`Step ${i + 1}: ${s.title}`} aria-current={i === idx ? "step" : undefined} className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition ${i === idx ? "bg-[#4ade80] text-zinc-950" : i < idx ? "bg-[#10a37f]/30 text-[#34d399]" : "border-2 border-[#2d2d30] text-[#a1a1aa] hover:border-[#10a37f]"}`}>{i + 1}</button>
        ))}
        <p className="ml-2 text-sm font-bold text-[#ececf1]">{step.title}</p>
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-[#2d2d30] bg-[#0b0b0c] p-4">
        <pre className="font-mono text-xs leading-6 sm:text-sm">
          {cliSteps.slice(0, idx + 1).flatMap((s, si) =>
            s.lines.map(([p, c], li) => (
              <div key={`${si}-${li}`} className={si === idx ? "" : "opacity-60"}>
                <span className="text-[#8e8ea0]">{p} </span>
                <span className="text-[#4ade80]">{c}</span>
              </div>
            ))
          )}
        </pre>
      </div>
      <p aria-live="polite" className="mt-4 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">{step.note}</p>
      <div className="mt-4 flex gap-2">
        <button disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition enabled:hover:border-[#10a37f] disabled:opacity-30">← Previous</button>
        <button disabled={idx === cliSteps.length - 1} onClick={() => setIdx(idx + 1)} className="rounded-lg bg-[#4ade80] px-4 py-2 text-sm font-bold text-zinc-950 transition enabled:hover:bg-[#22c55e] disabled:opacity-30">Next step →</button>
        <button onClick={() => setIdx(0)} className="rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition hover:border-[#10a37f]">Reset</button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* PAGE                                                                */
/* ------------------------------------------------------------------ */

// Set to false to make the topic nav scroll away with the page instead of sticking.
const STICKY_NAV = true;

export default function IpAddressingPage() {
  const [activeSection, setActiveSection] = useState("overview");
  const [activeClass, setActiveClass] = useState("C");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const navRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const cls = classes.find((c) => c.c === activeClass) ?? classes[2];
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
          <span className="text-[#c5c5d2]">IP Addresses</span>
        </nav>

        {/* HERO */}
        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Module 03</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">Device identification</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">IP Addresses (IPv4 and IPv6)</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              How devices are named on a network. Learn MAC vs IP, the five IPv4 classes, private and public ranges, subnet masks, and the 128-bit IPv6 address, then configure one on a router.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => goToSection("ipv4")} className="rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Explore IPv4 <span aria-hidden="true">→</span></button>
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

        {/* 01 ADDRESSES */}
        <section id="overview" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="01 · Core idea" title="What is an address?" description="An address tells us the actual location of something. A network uses three kinds, and each one answers a different question." />
          <div className="grid gap-4 lg:grid-cols-3">
            {addressTypes.map((a) => (
              <Card key={a.name}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold" style={{ color: a.color }}>{a.name}</h3>
                  <span className="rounded-md border border-[#3e3f4b] bg-[#121113] px-2 py-0.5 text-xs font-semibold text-[#c5c5d2]">{a.layer}</span>
                </div>
                <p className="mt-1 text-sm font-semibold text-[#ececf1]">{a.short}</p>
                <p className="mt-3 text-sm leading-6 text-[#a1a1aa]">{a.where}</p>
                <div className="mt-3"><Cmd>{a.example}</Cmd></div>
              </Card>
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-rose-300">MAC address</h3>
              <Bullets color="#fb7185" items={["MAC stands for Media Access Control.", "It is a physical address, 48 bits long, written in hexadecimal.", "It is local to the network and depends on the media (Ethernet).", "The first 24 bits identify the manufacturer. The last 24 bits identify the card."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-amber-300">IP address</h3>
              <Bullets color="#fbbf24" items={["IP stands for Internet Protocol.", "It is a logical address that gives a network device a logical identity.", "It is used to communicate between two network devices.", "Two versions are used worldwide: IPv4 and IPv6.", "Each IP is split into network bits and host bits."]} />
            </Card>
          </div>

          <Card className="mt-4">
            <h3 className="text-xl font-bold">MAC address vs IP address</h3>
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                  <tr><th className="px-4 py-3">Feature</th><th className="px-4 py-3 text-rose-300">MAC address</th><th className="px-4 py-3 text-amber-300">IP address</th></tr>
                </thead>
                <tbody className="text-[#c5c5d2]">
                  {ipVsMac.map((r) => (
                    <tr key={r[0]} className="border-t border-[#2d2d30]">
                      <td className="px-4 py-3 font-semibold text-[#ececf1]">{r[0]}</td>
                      <td className="px-4 py-3">{r[1]}</td>
                      <td className="px-4 py-3">{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="mt-4"><HopJourney /></div>
        </section>

        {/* 02 IPV4 */}
        <section id="ipv4" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="02 · IPv4" title="IPv4 and its five classes" description="IPv4 is a 32-bit logical address in dotted decimal. It has 4 octets, and each octet is separated by a dot." />
          <Card>
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
              <Bullets color="#10a37f" items={["IPv4 stands for Internet Protocol version 4.", "It is 32 bits long and divided into 4 octets of 8 bits each.", "It is responsible for communication between two network devices.", "Example: 192.168.1.10 = 11000000.10101000.00000001.00001010."]} />
              <div className="flex items-center gap-1.5 font-mono text-sm font-bold">
                {["192", "168", "1", "10"].map((v, i) => (
                  <span key={v} className="flex items-center gap-1.5">
                    <span className="rounded-lg border border-[#10a37f]/40 bg-[#10a37f]/10 px-3 py-2 text-[#34d399]">{v}</span>
                    {i < 3 && <span className="text-[#8e8ea0]">.</span>}
                  </span>
                ))}
              </div>
            </div>
          </Card>

          <h3 className="mb-3 mt-8 text-xl font-bold">Class explorer</h3>
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => (
              <button
                key={c.c}
                onClick={() => setActiveClass(c.c)}
                aria-pressed={activeClass === c.c}
                className="rounded-xl border-2 px-5 py-2.5 text-sm font-bold transition"
                style={{ borderColor: activeClass === c.c ? c.color : "#3e3f4b", backgroundColor: activeClass === c.c ? `${c.color}22` : "transparent", color: activeClass === c.c ? c.color : "#c5c5d2" }}
              >
                Class {c.c}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="mt-4 rounded-2xl border-2 bg-[#202123] p-5 md:p-7" style={{ borderColor: `${cls.color}88` }}>
            <p className="text-sm font-bold uppercase tracking-widest" style={{ color: cls.color }}>First octet {cls.range}</p>
            <h3 className="mt-1 text-2xl font-bold">Class {cls.c}</h3>
            <p className="mt-3 max-w-3xl leading-7 text-[#c5c5d2]">{cls.purpose}</p>
            <div className="mt-5 flex items-center gap-2" aria-label={`Class ${cls.c} notation ${cls.notation}`}>
              {cls.boxes.map((b, i) => (
                <span key={i} className="flex items-center gap-2">
                  <span className="flex h-12 w-14 items-center justify-center rounded-xl border-2 font-mono text-lg font-black" style={{ borderColor: b === "N" ? "#10a37f" : b === "H" ? "#fbbf24" : "#3e3f4b", color: b === "N" ? "#34d399" : b === "H" ? "#fbbf24" : "#8e8ea0", backgroundColor: b === "N" ? "#10a37f1a" : b === "H" ? "#fbbf241a" : "transparent" }}>{b}</span>
                  {i < 3 && <span className="text-[#8e8ea0]">.</span>}
                </span>
              ))}
            </div>
            <p className="mt-2 text-xs text-[#8e8ea0]">N = network octet, H = host octet</p>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Notation</p><p className="mt-1 font-mono text-sm text-[#ececf1]">{cls.notation}</p></div>
              <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Default mask</p><p className="mt-1 font-mono text-sm text-[#ececf1]">{cls.mask}</p></div>
              <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Usable hosts per network</p><p className="mt-1 font-mono text-sm text-[#ececf1]">{cls.hosts}</p></div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card className="border-[#10a37f]/30 bg-[#10a37f]/5">
              <h3 className="font-bold text-[#10a37f]">Purpose of the classes</h3>
              <Bullets color="#10a37f" items={["Classes A, B, and C are used for unicast and broadcast.", "Class D is reserved for multicasting.", "Class E is used for research and development."]} />
            </Card>
            <Card>
              <h3 className="font-bold text-amber-200">Special IPv4 addresses</h3>
              <Bullets color="#fbbf24" items={["127.0.0.1 is loopback. It points to your own machine.", "169.254.0.0/16 is APIPA. The OS picks one when no DHCP server answers.", "Private addresses are not routed on the Internet (see below)."]} />
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Private and public IPv4</h3>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h4 className="font-bold text-emerald-300">Private IPv4 ranges</h4>
              <div className="mt-3 overflow-x-auto rounded-xl border border-[#2d2d30]">
                <table className="w-full min-w-[360px] border-collapse text-left text-sm">
                  <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-3 py-3">Range</th><th className="px-3 py-3">Prefix</th><th className="px-3 py-3">Class</th></tr></thead>
                  <tbody className="text-[#c5c5d2]">
                    {privateRanges.map((r) => (
                      <tr key={r[0]} className="border-t border-[#2d2d30]"><td className="px-3 py-3 font-mono text-xs">{r[0]}</td><td className="px-3 py-3 font-bold text-[#10a37f]">{r[1]}</td><td className="px-3 py-3">{r[2]}</td></tr>
                    ))}
                    <tr className="border-t border-[#2d2d30]"><td className="px-3 py-3 font-mono text-xs">169.254.0.0 – 169.254.255.255</td><td className="px-3 py-3 font-bold text-[#fb7185]">/16</td><td className="px-3 py-3">APIPA</td></tr>
                  </tbody>
                </table>
              </div>
            </Card>
            <Card>
              <h4 className="font-bold text-cyan-300">Private vs public</h4>
              <div className="mt-3 overflow-x-auto rounded-xl border border-[#2d2d30]">
                <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                  <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-3 py-3">Feature</th><th className="px-3 py-3 text-emerald-300">Private</th><th className="px-3 py-3 text-cyan-300">Public</th></tr></thead>
                  <tbody className="text-[#c5c5d2]">
                    {privVsPub.map((r) => (
                      <tr key={r[0]} className="border-t border-[#2d2d30]"><td className="px-3 py-3 font-semibold text-[#ececf1]">{r[0]}</td><td className="px-3 py-3">{r[1]}</td><td className="px-3 py-3">{r[2]}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </section>

        {/* 03 MASKS */}
        <section id="masks" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="03 · Masks" title="Subnet mask and wildcard mask" description="An IP address alone does not say where the network part ends. The mask does. Try the inspector to see network bits and host bits." />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {maskTerms.map((m) => (
              <Card key={m.t}>
                <h3 className="font-bold" style={{ color: m.c }}>{m.t}</h3>
                <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">{m.d}</p>
              </Card>
            ))}
          </div>
          <h3 className="mb-3 mt-8 text-xl font-bold">IP inspector</h3>
          <Inspector />
        </section>

        {/* 04 IPV6 */}
        <section id="ipv6" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="04 · IPv6" title="IPv6: the 128-bit address" description="IPv6 is a 128-bit hexadecimal identity. It is used to communicate between two network devices, just like IPv4, but with a far larger address space." />
          <Card>
            <Bullets color="#10a37f" items={["IPv6 stands for Internet Protocol version 6.", "It is 128 bits long and written in hexadecimal.", "It has 8 blocks. Each block has 4 hex digits (1 hex digit = 4 bits).", "Blocks are separated by a colon (:).", "It has no broadcast. Multicast does that job."]} />
          </Card>

          <h3 className="mb-3 mt-8 text-xl font-bold">Address types</h3>
          <Card>
            <div className="overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-3">Type</th><th className="px-4 py-3">Prefix</th><th className="px-4 py-3">Meaning</th></tr></thead>
                <tbody>
                  {v6Types.map((t) => (
                    <tr key={t.name} className="border-t border-[#2d2d30] align-top">
                      <td className="px-4 py-3 font-bold" style={{ color: t.color }}>{t.name}</td>
                      <td className="px-4 py-3 font-mono font-bold text-[#ececf1]">{t.prefix}</td>
                      <td className="px-4 py-3 text-[#a1a1aa]">{t.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <h3 className="mb-3 mt-8 text-xl font-bold">IPv6 workbench</h3>
          <V6Tool />
        </section>

        {/* 05 ROUTER */}
        <section id="router" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="05 · Hands on" title="Configure IPv6 on a router" description="Follow the commands one step at a time. Each step adds a line to the terminal." />
          <CliStepper />
          <Card className="mt-4">
            <h3 className="text-xl font-bold">Command reference</h3>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {verifyCmds.map((v) => (
                <div key={v.cmd} className="rounded-xl bg-[#121113] p-4">
                  <p className="text-sm font-bold">{v.what}</p>
                  <div className="mt-2"><Cmd>{v.cmd}</Cmd></div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-[#8e8ea0]">Commands are for Cisco IOS. Use them only on your own lab devices or a simulator such as Packet Tracer.</p>
          </Card>
        </section>

        {/* 06 REVISION */}
        <section id="revise" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="06 · Revise" title="Cheat sheet and quick quiz" description="Read this before an exam or an interview. Then test yourself." />
          <div className="overflow-x-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123]">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-4">Topic</th><th className="px-4 py-4">Remember</th></tr></thead>
              <tbody>
                {cheat.map((r) => (
                  <tr key={r[0]} className="border-t border-[#2d2d30]">
                    <td className="px-4 py-3 font-bold text-[#10a37f]">{r[0]}</td>
                    <td className="px-4 py-3 text-[#c5c5d2]">{r[1]}</td>
                  </tr>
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
          <Link href="/networking/osi-model" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white"><span aria-hidden="true">←</span> Back to OSI model</Link>
          <div className="text-center md:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-[#8e8ea0]">Up next</p>
            <p className="mt-1 text-sm text-[#c5c5d2]">Module 04: Subnetting and supernetting</p>
          </div>
          <Link href="/networking/subnetting" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-6 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Next module <span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </div>
  );
}
