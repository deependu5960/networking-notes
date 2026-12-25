"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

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
const toNum = (o: number[]) => o[0] * 16777216 + o[1] * 65536 + o[2] * 256 + o[3];
const toDotted = (n: number) => [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join(".");
function maskOctets(prefix: number): number[] {
  return [0, 1, 2, 3].map((i) => {
    const bits = Math.min(8, Math.max(0, prefix - 8 * i));
    return bits === 0 ? 0 : 256 - 2 ** (8 - bits);
  });
}

type Line = [string, string];

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

const boot = [
  { t: "Link comes up", d: "The cable or Wi-Fi connects (Layers 1 and 2).", c: "#94a3b8" },
  { t: "DHCP", d: "The laptop gets an IP, mask, gateway, and DNS server.", c: "#34d399" },
  { t: "DNS", d: "The name www.example.com is turned into an IP address.", c: "#22d3ee" },
  { t: "TCP and TLS", d: "A connection to that IP on port 443 is set up and secured.", c: "#c084fc" },
  { t: "HTTP", d: "The browser asks for the page and the server replies.", c: "#fbbf24" },
];

const dora = [
  { name: "Discover", from: "client", color: "#fbbf24", src: "0.0.0.0 : 68", dst: "255.255.255.255 : 67", cast: "Broadcast", says: "Is there a DHCP server out there? I need an IP address.", payload: ["Client MAC address", "Optional: requested options"], state: "No IP yet (0.0.0.0)", note: "The client has no address yet, so it uses 0.0.0.0 as the source and broadcasts to everyone." },
  { name: "Offer", from: "server", color: "#22d3ee", src: "10.1.1.1 : 67", dst: "255.255.255.255 : 68 (or unicast to the client)", cast: "Broadcast or unicast", says: "I can lease you 10.1.1.10. Here are the details.", payload: ["IP 10.1.1.10", "Mask 255.255.255.0", "Gateway 10.1.1.1", "DNS 12.1.1.100", "Lease 24 h"], state: "Still no IP. Offer received", note: "Every server that hears the Discover can send an offer, so the client may get more than one." },
  { name: "Request", from: "client", color: "#c084fc", src: "0.0.0.0 : 68", dst: "255.255.255.255 : 67", cast: "Broadcast", says: "I accept 10.1.1.10 from server 10.1.1.1.", payload: ["Chosen IP address", "Chosen server ID"], state: "Asking for 10.1.1.10", note: "It is a broadcast on purpose. Other servers that made offers learn they were not chosen and take their offers back." },
  { name: "Acknowledge", from: "server", color: "#34d399", src: "10.1.1.1 : 67", dst: "255.255.255.255 : 68 (or unicast to the client)", cast: "Broadcast or unicast", says: "Confirmed. The lease is yours.", payload: ["Lease time", "Final options"], state: "Configured: 10.1.1.10/24", note: "The client may check the address (for example with ARP) before it uses it. If it is already in use, the client sends a decline and starts again." },
];

const dhcpExtra = [
  ["DHCPNAK", "Server to client", "Refuses a request, for example when the address is no longer valid on that network."],
  ["DHCPDECLINE", "Client to server", "The client found that the offered address is already in use."],
  ["DHCPRELEASE", "Client to server", "The client hands its lease back early."],
  ["DHCPINFORM", "Client to server", "The client has a static IP and only asks for options such as DNS."],
];

const dnsRecords = [
  ["A", "Name to IPv4 address", "www  A  203.0.113.10"],
  ["AAAA", "Name to IPv6 address", "www  AAAA  2001:db8::10"],
  ["CNAME", "An alias for another name", "shop  CNAME  www.example.com"],
  ["MX", "Mail server for the domain", "example.com  MX  10 mail.example.com"],
  ["NS", "Name server for the zone", "example.com  NS  ns1.example.com"],
  ["PTR", "IP address back to a name (reverse lookup)", "10.113.0.203.in-addr.arpa  PTR  www.example.com"],
  ["TXT", "Free text, used for SPF and verification", "example.com  TXT  \"v=spf1 -all\""],
];

const hierarchy = [
  { t: "Root name servers", d: "The top of the tree, written as a dot (.). They do not know normal host addresses. They only point to the right TLD servers. There are 13 root server names (A to M) served from hundreds of locations.", c: "#fb7185" },
  { t: "Top-level domain (TLD) servers", d: "One set for each ending such as .com, .org, .uk, or .in. They point to the authoritative servers of each domain.", c: "#fbbf24" },
  { t: "Authoritative name servers", d: "They hold the real records for a domain and give the final answer.", c: "#34d399" },
];

const dnsTerm: Line[] = [
  ["R1(config)#", "ip name-server 12.1.1.100"],
  ["R1(config)#", "ip domain-lookup"],
  ["R1(config)#", "ip host WEB1 10.1.1.50"],
  ["R1#", "ping www.example.com"],
  ["R1#", "show hosts"],
];

const trouble = [
  ["PC shows 169.254.x.x", "The client got no DHCP reply and used APIPA.", "Check the cable and VLAN, the server, the pool, and the relay (ip helper-address)."],
  ["DHCP works in one VLAN only", "The other VLANs have no relay toward the DHCP server.", "Add ip helper-address on each client-facing interface."],
  ["Wrong gateway or mask", "The pool has wrong settings.", "Fix network and default-router in the pool, then release and renew."],
  ["Duplicate IP warnings", "DHCP leased an address that is used statically.", "Exclude the gateway and all static addresses from the pool."],
  ["Ping 8.8.8.8 works, names fail", "The network path is fine. DNS is the problem.", "Check the DNS server address from DHCP, then test with nslookup or dig."],
  ["One site is wrong or old", "A cached or wrong record.", "Flush the cache and check the record and its TTL."],
];

const threats = [
  { t: "Rogue DHCP server", c: "#fb7185", risk: "A fake server hands out a wrong gateway or DNS, so traffic goes through the attacker.", fix: "Turn on DHCP snooping and trust only the real server's port." },
  { t: "DHCP starvation", c: "#fbbf24", risk: "An attacker requests every address in the pool with fake MACs, so real users get nothing.", fix: "Use port security to limit MACs per port, plus DHCP snooping rate limits." },
  { t: "DNS spoofing and cache poisoning", c: "#c084fc", risk: "A forged answer sends users to a fake site.", fix: "Use DNSSEC, random source ports, and trusted resolvers." },
  { t: "Open resolver abuse", c: "#22d3ee", risk: "A public resolver can be used to amplify attack traffic.", fix: "Answer only your own clients and rate-limit responses." },
];

const clientCmds = [
  { what: "See IP, mask, gateway, DNS", cmds: ["ipconfig /all", "ip a"] },
  { what: "Release and renew a lease", cmds: ["ipconfig /release", "ipconfig /renew"] },
  { what: "Look up a name", cmds: ["nslookup www.example.com", "dig www.example.com A"] },
  { what: "Clear the DNS cache", cmds: ["ipconfig /flushdns"] },
];

const mistakes = [
  "DHCP hands out much more than an IP address: also the mask, default gateway, DNS server, and a lease time.",
  "Exclude the gateway and any static addresses from the pool, or DHCP may lease them and cause duplicate IPs.",
  "Routers do not forward broadcasts. Put ip helper-address on the interface that faces the clients, and point it at the server.",
  "ip helper-address also forwards some other UDP services (such as DNS, TFTP, and NetBIOS) by default, not only DHCP.",
  "DNS uses UDP for most queries and TCP for large answers and zone transfers. Both use port 53.",
  "Root servers do not know the address of www.example.com. They only point to the TLD servers.",
  "A recursive resolver does the lookups for clients. An authoritative server holds the real records. They are different jobs.",
  "DNS answers are cached for the record's TTL, so a change can take time to spread.",
];

const quiz = [
  { q: "Which UDP ports do a DHCP server and a DHCP client use?", options: ["Server 68, client 67", "Server 67, client 68", "Both use 53"], answer: 1, why: "The server listens on UDP 67 and the client on UDP 68." },
  { q: "Which DHCP message does a new client broadcast first?", options: ["Discover", "Offer", "Request"], answer: 0, why: "DORA starts with Discover. The client has no IP yet, so it broadcasts." },
  { q: "The DHCP server is on another network. Which command makes the router pass client requests to it?", options: ["ip dhcp pool", "ip helper-address", "ip name-server"], answer: 1, why: "Routers block broadcasts. ip helper-address on the client-facing interface forwards them as unicast." },
  { q: "A PC has the address 169.254.20.5. What happened?", options: ["It got a public IP", "The DHCP server did not answer, so it used APIPA", "It is the loopback address"], answer: 1, why: "169.254.0.0/16 is APIPA, a fallback address the OS gives itself when DHCP fails." },
  { q: "In what order does a resolver ask the DNS servers?", options: ["Authoritative, TLD, root", "Root, TLD, authoritative", "TLD, root, authoritative"], answer: 1, why: "The root points to the TLD servers, the TLD servers point to the authoritative server, and that server gives the answer." },
  { q: "Which port and transport does DNS use?", options: ["Port 53, UDP and TCP", "Port 67, UDP only", "Port 23, TCP only"], answer: 0, why: "DNS uses port 53. UDP for normal queries and TCP for large answers and zone transfers." },
  { q: "Which DNS record maps a name to an IPv6 address?", options: ["A", "MX", "AAAA"], answer: 2, why: "A is for IPv4 and AAAA is for IPv6." },
  { q: "Which of these is a country domain?", options: [".org", ".in", ".edu"], answer: 1, why: ".org and .edu are generic domains. .in (India) is a country domain." },
];

const sections = [
  { id: "overview", label: "Overview" },
  { id: "dhcp", label: "DHCP" },
  { id: "relay", label: "Relay and pool" },
  { id: "dns", label: "DNS" },
  { id: "trouble", label: "Troubleshooting" },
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
      {items.map((it, i) => (
        <li key={i} className="flex gap-2"><span aria-hidden="true" style={{ color }}>▸</span><span>{it}</span></li>
      ))}
    </ul>
  );
}

function Table({ head, rows, min = 520 }: { head: string[]; rows: React.ReactNode[][]; min?: number }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#2d2d30]">
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth: min }}>
        <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
          <tr>{head.map((h, i) => <th key={i} className="px-4 py-3">{h}</th>)}</tr>
        </thead>
        <tbody className="text-[#c5c5d2]">
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-[#2d2d30] align-top">
              {r.map((c, j) => <td key={j} className={`px-4 py-3 ${j === 0 ? "font-semibold text-[#ececf1]" : ""}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Term({ lines, title }: { lines: Line[]; title?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#2d2d30] bg-[#0b0b0c] p-4">
      {title && <p className="mb-2 text-xs font-bold text-[#8e8ea0]">{title}</p>}
      <pre className="font-mono text-xs leading-6 sm:text-sm">
        {lines.map(([p, c], i) => (
          <div key={i}><span className="text-[#8e8ea0]">{p} </span><span className="text-[#4ade80]">{c}</span></div>
        ))}
      </pre>
    </div>
  );
}

function StepDots({ count, idx, onSelect, label }: { count: number; idx: number; onSelect: (i: number) => void; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {Array.from({ length: count }, (_, i) => (
        <button key={i} onClick={() => onSelect(i)} aria-label={`${label} ${i + 1}`} aria-current={i === idx ? "step" : undefined} className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition ${i === idx ? "bg-[#4ade80] text-zinc-950" : i < idx ? "bg-[#10a37f]/30 text-[#34d399]" : "border-2 border-[#2d2d30] text-[#a1a1aa] hover:border-[#10a37f]"}`}>{i + 1}</button>
      ))}
    </div>
  );
}

/* ---------- DORA stepper ---------- */

function DoraStepper() {
  const [idx, setIdx] = useState(0);
  const s = dora[idx];
  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <StepDots count={4} idx={idx} onSelect={setIdx} label="DORA step" />
        <p className="text-sm font-bold" style={{ color: s.color }}>{s.name}</p>
      </div>
      <div className="mt-4 rounded-xl bg-[#121113] p-3">
        <svg viewBox="0 0 560 290" role="img" aria-label="DHCP Discover, Offer, Request, Acknowledge between client and server" className="h-auto w-full">
          <rect x="30" y="8" width="120" height="34" rx="9" fill="#202123" stroke="#3e3f4b" />
          <text x="90" y="30" fill="#ececf1" fontSize="13" fontWeight="800" textAnchor="middle">Client</text>
          <rect x="410" y="8" width="120" height="34" rx="9" fill="#202123" stroke="#3e3f4b" />
          <text x="470" y="30" fill="#ececf1" fontSize="13" fontWeight="800" textAnchor="middle">DHCP server</text>
          <line x1="90" y1="42" x2="90" y2="282" stroke="#3e3f4b" strokeWidth="2" />
          <line x1="470" y1="42" x2="470" y2="282" stroke="#3e3f4b" strokeWidth="2" />
          {dora.map((d, i) => {
            const y = 78 + i * 62;
            const toRight = d.from === "client";
            const x1 = toRight ? 96 : 464;
            const x2 = toRight ? 464 : 96;
            const dir = toRight ? 1 : -1;
            const active = i === idx;
            const done = i < idx;
            const col = active ? d.color : done ? `${d.color}88` : "#2d2d30";
            return (
              <g key={d.name}>
                <line x1={x1} y1={y} x2={x2} y2={y} stroke={col} strokeWidth={active ? 4 : 2} strokeDasharray={!active && !done ? "5 5" : undefined} />
                <polygon points={`${x2},${y} ${x2 - 11 * dir},${y - 6} ${x2 - 11 * dir},${y + 6}`} fill={col} />
                <text x="280" y={y - 10} fill={active ? d.color : done ? "#a1a1aa" : "#52525b"} fontSize="12.5" fontWeight="800" textAnchor="middle">{i + 1}. {d.name}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div aria-live="polite" className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl bg-[#121113] p-4">
          <p className="text-sm font-bold text-[#ececf1]">&ldquo;{s.says}&rdquo;</p>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#8e8ea0]">Source</dt><dd className="font-mono text-[#c5c5d2]">{s.src}</dd></div>
            <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#8e8ea0]">Destination</dt><dd className="font-mono text-[#c5c5d2]">{s.dst}</dd></div>
            <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#8e8ea0]">Type</dt><dd className="font-bold" style={{ color: s.color }}>{s.cast}</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            {s.payload.map((p) => <span key={p} className="rounded-md border border-[#3e3f4b] bg-[#202123] px-2 py-1 text-xs text-[#c5c5d2]">{p}</span>)}
          </div>
        </div>
        <div className="rounded-xl bg-[#121113] p-4">
          <p className="text-xs font-bold text-[#8e8ea0]">Client state</p>
          <p className="mt-1 font-mono text-sm font-bold text-[#10a37f]">{s.state}</p>
          <p className="mt-3 text-sm leading-6 text-[#c5c5d2]">{s.note}</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <button disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition enabled:hover:border-[#10a37f] disabled:opacity-30">← Previous</button>
        <button disabled={idx === 3} onClick={() => setIdx(idx + 1)} className="rounded-lg bg-[#4ade80] px-4 py-2 text-sm font-bold text-zinc-950 transition enabled:hover:bg-[#22c55e] disabled:opacity-30">Next message →</button>
        <button onClick={() => setIdx(0)} className="rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition hover:border-[#10a37f]">Reset</button>
      </div>
    </Card>
  );
}

/* ---------- Lease timeline ---------- */

function LeaseTimeline() {
  const [hours, setHours] = useState(24);
  const f = (n: number) => `${Number(n.toFixed(2))} h`;
  return (
    <Card className="p-4 md:p-6">
      <div className="flex items-center justify-between text-sm">
        <span className="font-bold">Lease time</span>
        <span className="font-mono font-bold text-[#10a37f]">{hours} h</span>
      </div>
      <input type="range" min={1} max={72} value={hours} onChange={(e) => setHours(Number(e.target.value))} aria-label="Lease time in hours" className="mt-3 h-2 w-full max-w-md cursor-pointer accent-[#10a37f]" />
      <div className="mt-5 flex h-9 overflow-hidden rounded-xl text-xs font-bold text-zinc-950">
        <div className="flex items-center justify-center bg-[#34d399]" style={{ width: "50%" }}>Using the lease</div>
        <div className="flex items-center justify-center bg-[#fbbf24]" style={{ width: "37.5%" }}>Renew</div>
        <div className="flex items-center justify-center bg-[#fb7185]" style={{ width: "12.5%" }}>Rebind</div>
      </div>
      <div className="relative mt-1 h-5 text-xs text-[#a1a1aa]">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: "50%" }}>{f(hours * 0.5)}</span>
        <span className="absolute -translate-x-1/2" style={{ left: "87.5%" }}>{f(hours * 0.875)}</span>
        <span className="absolute right-0">{f(hours)}</span>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]"><span className="font-bold text-emerald-300">0 to 50%.</span> The client uses its address normally.</div>
        <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]"><span className="font-bold text-amber-300">At 50% (T1).</span> The client asks the same server to renew, by unicast.</div>
        <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]"><span className="font-bold text-rose-300">At 87.5% (T2).</span> If that server is silent, the client broadcasts to any server to rebind.</div>
      </div>
    </Card>
  );
}

/* ---------- Relay demo ---------- */

function RelayDemo() {
  const [on, setOn] = useState(false);
  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#a1a1aa]">The DHCP server is on another network. Routers do not forward broadcasts, so the Discover is stopped unless a relay agent is set.</p>
        <button onClick={() => setOn(!on)} aria-pressed={on} className={`rounded-xl px-4 py-2 text-sm font-bold transition ${on ? "bg-[#4ade80] text-zinc-950 hover:bg-[#22c55e]" : "bg-[#10a37f]/15 text-[#10a37f] hover:bg-[#10a37f]/25"}`}>{on ? "Remove ip helper-address" : "Add ip helper-address"}</button>
      </div>
      <div className="mt-4 rounded-xl bg-[#121113] p-3">
        <svg viewBox="0 0 600 190" role="img" aria-label="DHCP Discover reaching or not reaching a remote server" className="h-auto w-full">
          <line x1="110" y1="95" x2="260" y2="95" stroke="#fbbf24" strokeWidth="3" />
          <polygon points="260,95 249,89 249,101" fill="#fbbf24" />
          <text x="185" y="82" fill="#fbbf24" fontSize="11" fontWeight="700" textAnchor="middle">Discover (broadcast)</text>
          {on ? (
            <>
              <line x1="340" y1="95" x2="490" y2="95" stroke="#34d399" strokeWidth="3" />
              <polygon points="490,95 479,89 479,101" fill="#34d399" />
              <text x="415" y="82" fill="#34d399" fontSize="11" fontWeight="700" textAnchor="middle">Unicast to 23.1.1.3</text>
            </>
          ) : (
            <>
              <line x1="340" y1="95" x2="490" y2="95" stroke="#3e3f4b" strokeWidth="2" strokeDasharray="5 5" />
              <text x="300" y="150" fill="#fb7185" fontSize="22" fontWeight="900" textAnchor="middle">✕</text>
              <text x="300" y="172" fill="#fb7185" fontSize="11" fontWeight="700" textAnchor="middle">Broadcast stops here</text>
            </>
          )}
          {[{ x: 70, l: "Client", s: "10.1.1.0/24" }, { x: 300, l: "Router", s: on ? "helper on G0/1" : "no helper" }, { x: 530, l: "DHCP server", s: "23.1.1.3" }].map((n) => (
            <g key={n.l}>
              <rect x={n.x - 52} y="70" width="104" height="50" rx="11" fill="#202123" stroke="#3e3f4b" strokeWidth="1.5" />
              <text x={n.x} y="92" fill="#ececf1" fontSize="12.5" fontWeight="800" textAnchor="middle">{n.l}</text>
              <text x={n.x} y="108" fill="#a1a1aa" fontSize="10" textAnchor="middle">{n.s}</text>
            </g>
          ))}
        </svg>
      </div>
      <p aria-live="polite" className="mt-3 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
        {on
          ? "The router catches the broadcast and forwards it as a unicast to 23.1.1.3. It stamps its own address from the client network (the giaddr field) so the server knows which pool to use and where to send the reply."
          : "Without a relay, the server never hears the Discover. The client waits and falls back to an APIPA address (169.254.x.x)."}
      </p>
      <div className="mt-3"><Term lines={[["R1(config)#", "interface g0/1"], ["R1(config-if)#", "ip helper-address 23.1.1.3"]]} /></div>
    </Card>
  );
}

/* ---------- Pool builder ---------- */

function PoolBuilder() {
  const [name, setName] = useState("Alfa");
  const [netText, setNetText] = useState("10.1.1.0");
  const [prefix, setPrefix] = useState(24);
  const [gwText, setGwText] = useState("10.1.1.1");
  const [dnsText, setDnsText] = useState("12.1.1.100");
  const [reserved, setReserved] = useState(10);
  const [lease, setLease] = useState(1);

  const net = parseV4(netText);
  const gw = parseV4(gwText);
  const dns = dnsText.trim() === "" ? null : parseV4(dnsText);
  const size = 2 ** (32 - prefix);
  const netStart = net ? Math.floor(toNum(net) / size) * size : 0;
  const last = netStart + size - 1;
  const mask = maskOctets(prefix).join(".");
  const gwNum = gw ? toNum(gw) : 0;
  const gwIn = !!gw && gwNum > netStart && gwNum < last;
  const exFirst = netStart + 1;
  const exLast = exFirst + reserved - 1;
  const tooMany = reserved > size - 2;
  const nameOk = /^[A-Za-z0-9_-]+$/.test(name);

  const errors: string[] = [];
  if (!nameOk) errors.push("Pool name can use letters, numbers, dash, and underscore only.");
  if (!net) errors.push("Enter a valid network address, for example 10.1.1.0.");
  if (net && !gw) errors.push("Enter a valid default router address.");
  if (net && gw && !gwIn) errors.push("The default router must be a usable address inside the network.");
  if (dnsText.trim() !== "" && !dns) errors.push("The DNS server address is not valid. Leave it empty to skip it.");
  if (tooMany) errors.push("You reserved more addresses than the network has.");

  const lines: Line[] = [];
  if (errors.length === 0 && net && gw) {
    if (reserved > 0) lines.push(["R1(config)#", reserved === 1 ? `ip dhcp excluded-address ${toDotted(exFirst)}` : `ip dhcp excluded-address ${toDotted(exFirst)} ${toDotted(exLast)}`]);
    lines.push(["R1(config)#", `ip dhcp pool ${name}`]);
    lines.push(["R1(dhcp-config)#", `network ${toDotted(netStart)} ${mask}`]);
    lines.push(["R1(dhcp-config)#", `default-router ${gwText.trim()}`]);
    if (dns) lines.push(["R1(dhcp-config)#", `dns-server ${dnsText.trim()}`]);
    lines.push(["R1(dhcp-config)#", `lease ${lease}`]);
    lines.push(["R1(dhcp-config)#", "exit"]);
  }
  const gwExcluded = gwIn && reserved > 0 && gwNum >= exFirst && gwNum <= exLast;

  const field = "mt-1.5 w-full rounded-lg border-2 border-[#2d2d30] bg-[#121113] px-3 py-2 font-mono text-sm text-[#ececf1] outline-none transition focus:border-[#10a37f]";
  return (
    <Card className="p-4 md:p-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <label><span className="text-xs font-bold text-[#a1a1aa]">Pool name</span><input value={name} onChange={(e) => setName(e.target.value)} className={field} spellCheck={false} /></label>
        <label><span className="text-xs font-bold text-[#a1a1aa]">Network address</span><input value={netText} onChange={(e) => setNetText(e.target.value)} className={field} spellCheck={false} /></label>
        <label>
          <span className="flex justify-between text-xs font-bold text-[#a1a1aa]"><span>Prefix</span><span className="font-mono text-[#10a37f]">/{prefix} · {mask}</span></span>
          <input type="range" min={8} max={30} value={prefix} onChange={(e) => setPrefix(Number(e.target.value))} aria-label="Prefix length" className="mt-3 h-2 w-full cursor-pointer accent-[#10a37f]" />
        </label>
        <label><span className="text-xs font-bold text-[#a1a1aa]">Default router (gateway)</span><input value={gwText} onChange={(e) => setGwText(e.target.value)} className={field} spellCheck={false} /></label>
        <label><span className="text-xs font-bold text-[#a1a1aa]">DNS server (optional)</span><input value={dnsText} onChange={(e) => setDnsText(e.target.value)} className={field} spellCheck={false} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label><span className="text-xs font-bold text-[#a1a1aa]">Reserve first N</span><input type="number" min={0} max={250} value={reserved} onChange={(e) => setReserved(Math.min(250, Math.max(0, parseInt(e.target.value, 10) || 0)))} className={field} /></label>
          <label><span className="text-xs font-bold text-[#a1a1aa]">Lease (days)</span><input type="number" min={1} max={30} value={lease} onChange={(e) => setLease(Math.min(30, Math.max(1, parseInt(e.target.value, 10) || 1)))} className={field} /></label>
        </div>
      </div>

      <div aria-live="polite" className="mt-5">
        {errors.length > 0 ? (
          <ul role="alert" className="space-y-1 rounded-xl bg-rose-400/10 p-4 text-sm leading-6 text-rose-200">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
        ) : (
          <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
            <Term title="Generated configuration" lines={lines} />
            <div className="space-y-3">
              <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
                <p><span className="font-bold text-[#ececf1]">Usable addresses:</span> {(size - 2).toLocaleString("en-US")}</p>
                <p><span className="font-bold text-[#ececf1]">Reserved (excluded):</span> {reserved}</p>
                <p><span className="font-bold text-[#ececf1]">Left for clients:</span> {Math.max(0, size - 2 - reserved).toLocaleString("en-US")}</p>
              </div>
              {!gwExcluded && <p className="rounded-xl bg-amber-300/10 p-4 text-sm leading-6 text-amber-100">The gateway address is not in the excluded range. DHCP could lease it to a client and cause a duplicate IP. Reserve the first addresses or exclude it.</p>}
            </div>
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2"><Cmd>show ip dhcp binding</Cmd><Cmd>show ip dhcp pool</Cmd><Cmd>show ip dhcp conflict</Cmd><Cmd>ip address dhcp</Cmd></div>
      <p className="mt-2 text-xs text-[#8e8ea0]">The last command goes on a router interface that should get its own address from DHCP. A DHCP server can run on a router or a Layer 3 switch.</p>
    </Card>
  );
}

/* ---------- DNS resolution simulator ---------- */

function domainType(tld: string) {
  if (["com", "org", "edu", "net", "gov", "mil", "int", "info"].includes(tld)) return "Generic domain";
  if (tld.length === 2) return "Country domain";
  return "Other top-level domain";
}

function DnsSim() {
  const [text, setText] = useState("www.example.com");
  const [idx, setIdx] = useState(0);
  const d = text.trim().toLowerCase().replace(/\.$/, "");
  const ok = /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(d);
  const labels = ok ? d.split(".") : [];
  const tld = ok ? labels[labels.length - 1] : "com";
  const second = ["co", "com", "org", "net", "ac", "gov", "edu"];
  const reg = ok ? (labels.length >= 3 && tld.length === 2 && second.includes(labels[labels.length - 2]) ? labels.slice(-3).join(".") : labels.slice(-2).join(".")) : "example.com";
  const name = ok ? d : "www.example.com";

  const steps = [
    { t: "Check local caches", q: `Does this device already know ${name}?`, a: "It checks the browser cache, the OS cache, and the hosts file. If the answer is there, the lookup ends here.", hi: "client" },
    { t: "Ask the recursive resolver", q: `Client asks its DNS server: what is the A record for ${name}?`, a: "The resolver is the DNS server given by DHCP, such as your ISP or 8.8.8.8. If it has no cached answer, it does the rest of the work.", hi: "client-resolver" },
    { t: "Ask a root server", q: `Resolver asks a root server: who handles .${tld}?`, a: `The root server does not know the host. It replies with a referral to the .${tld} TLD servers.`, hi: "root" },
    { t: "Ask the TLD server", q: `Resolver asks a .${tld} server: who handles ${reg}?`, a: `The TLD server replies with a referral to the authoritative name servers for ${reg}.`, hi: "tld" },
    { t: "Ask the authoritative server", q: `Resolver asks the authoritative server: what is the A record for ${name}?`, a: "It holds the real record and answers: 203.0.113.10, with a TTL of 300 seconds (a documentation example address).", hi: "auth" },
    { t: "Cache and reply", q: "Resolver stores the answer and replies to the client.", a: "The client connects to 203.0.113.10. The resolver keeps the answer for the TTL, so the next lookup is instant.", hi: "client-resolver" },
  ];
  const s = steps[idx];
  const link = (k: string) => (s.hi === k ? "#10a37f" : "#3e3f4b");
  const lw = (k: string) => (s.hi === k ? 4 : 2);

  return (
    <Card className="p-4 md:p-6">
      <label className="block max-w-md">
        <span className="text-sm font-bold">Domain name</span>
        <input value={text} onChange={(e) => { setText(e.target.value); setIdx(0); }} spellCheck={false} aria-invalid={!ok} className="mt-2 w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] px-4 py-2.5 font-mono text-sm outline-none focus:border-[#10a37f]" />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {["www.example.com", "www.bbc.co.uk", "mit.edu", "gov.in"].map((x) => (
          <button key={x} onClick={() => { setText(x); setIdx(0); }} className="rounded-lg border border-[#3e3f4b] bg-[#121113] px-2.5 py-1 font-mono text-xs text-[#c5c5d2] transition hover:border-[#10a37f]">{x}</button>
        ))}
      </div>
      {!ok ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-400/10 p-4 text-sm text-rose-200">Enter a domain such as www.example.com. Showing the example below.</p>
      ) : (
        <p className="mt-4 text-sm text-[#a1a1aa]">.{tld} is a <span className="font-bold text-[#ececf1]">{domainType(tld).toLowerCase()}</span>. The name reads right to left: root (.), then .{tld}, then {reg}.</p>
      )}

      <div className="mt-4 rounded-xl bg-[#121113] p-3">
        <svg viewBox="0 0 620 210" role="img" aria-label="Client, resolver, and root, TLD, and authoritative servers" className="h-auto w-full">
          <line x1="150" y1="105" x2="270" y2="105" stroke={link("client-resolver")} strokeWidth={lw("client-resolver")} />
          <line x1="330" y1="95" x2="470" y2="35" stroke={link("root")} strokeWidth={lw("root")} />
          <line x1="330" y1="105" x2="470" y2="105" stroke={link("tld")} strokeWidth={lw("tld")} />
          <line x1="330" y1="115" x2="470" y2="175" stroke={link("auth")} strokeWidth={lw("auth")} />
          {[
            { x: 90, y: 105, l: "Client", k: "client" },
            { x: 300, y: 105, l: "Resolver", k: "resolver" },
            { x: 530, y: 35, l: "Root (.)", k: "root" },
            { x: 530, y: 105, l: `TLD .${tld}`, k: "tld" },
            { x: 530, y: 175, l: "Authoritative", k: "auth" },
          ].map((n) => {
            const on = s.hi === n.k || (s.hi === "client-resolver" && (n.k === "client" || n.k === "resolver"));
            return (
              <g key={n.k}>
                <rect x={n.x - 60} y={n.y - 22} width="120" height="44" rx="11" fill={on ? "#10a37f33" : "#202123"} stroke={on ? "#10a37f" : "#3e3f4b"} strokeWidth={on ? 2.5 : 1.5} />
                <text x={n.x} y={n.y + 5} fill="#ececf1" fontSize="12.5" fontWeight="800" textAnchor="middle">{n.l}</text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <StepDots count={steps.length} idx={idx} onSelect={setIdx} label="Lookup step" />
        <p className="text-sm font-bold text-[#ececf1]">{s.t}</p>
      </div>
      <div aria-live="polite" className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Question</p><p className="mt-1 text-sm leading-6 text-[#ececf1]">{s.q}</p></div>
        <div className="rounded-xl bg-[#121113] p-4"><p className="text-xs font-bold text-[#8e8ea0]">Answer</p><p className="mt-1 text-sm leading-6 text-[#c5c5d2]">{s.a}</p></div>
      </div>
      <div className="mt-4 flex gap-2">
        <button disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition enabled:hover:border-[#10a37f] disabled:opacity-30">← Previous</button>
        <button disabled={idx === steps.length - 1} onClick={() => setIdx(idx + 1)} className="rounded-lg bg-[#4ade80] px-4 py-2 text-sm font-bold text-zinc-950 transition enabled:hover:bg-[#22c55e] disabled:opacity-30">Next step →</button>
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

export default function ServicesPage() {
  const [activeSection, setActiveSection] = useState("overview");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const navRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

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
          <span className="text-[#c5c5d2]">Network Services</span>
        </nav>

        {/* HERO */}
        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Module 07</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">Automated services</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">Network Services: DHCP and DNS</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              Two services that make a network usable without manual work. DHCP gives every device an address. DNS turns names into addresses. Step through both and build a DHCP pool.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => goToSection("dhcp")} className="rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Explore DHCP <span aria-hidden="true">→</span></button>
              <button onClick={() => goToSection("dns")} className="rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#ececf1] transition hover:border-[#10a37f]">Jump to DNS</button>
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
          <SectionHeading eyebrow="01 · Core idea" title="Why we need network services" description="Both services work at Layer 7 and run in the background every time a device joins a network and opens a website." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">DHCP</h3>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">Gives a device its IP address automatically, so nobody has to type settings on every machine.</p>
              <div className="mt-3 flex flex-wrap gap-2"><Cmd>UDP 67 (server)</Cmd><Cmd>UDP 68 (client)</Cmd></div>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-cyan-300">DNS</h3>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">Turns a hostname like google.com into an IP address, so people can use names instead of numbers.</p>
              <div className="mt-3 flex flex-wrap gap-2"><Cmd>UDP and TCP 53</Cmd></div>
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">What happens when a laptop joins and opens a website</h3>
          <div className="grid gap-3 md:grid-cols-5">
            {boot.map((b, i) => (
              <div key={b.t} className="rounded-xl border border-[#2d2d30] bg-[#202123] p-4">
                <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-zinc-950" style={{ backgroundColor: b.c }}>{i + 1}</span>
                <p className="mt-3 font-bold" style={{ color: b.c }}>{b.t}</p>
                <p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{b.d}</p>
              </div>
            ))}
          </div>

          <Card className="mt-4">
            <h3 className="text-lg font-bold">Quick comparison</h3>
            <div className="mt-3"><Table head={["", "DHCP", "DNS"]} rows={[["Full name", "Dynamic Host Configuration Protocol", "Domain Name System"], ["Job", "Assigns IP settings dynamically", "Resolves hostnames to IP addresses"], ["Layer", "Layer 7", "Layer 7"], ["Transport", "UDP", "UDP and TCP"], ["Port", "67 (server), 68 (client)", "53"], ["Open standard", "Yes", "Yes"]]} /></div>
          </Card>
        </section>

        {/* 02 DHCP */}
        <section id="dhcp" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="02 · Addresses" title="DHCP: Dynamic Host Configuration Protocol" description="An open-standard, UDP-based protocol that assigns IP addresses dynamically. A DHCP server can run on a router or a Layer 3 switch." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">Why we use DHCP</h3>
              <Bullets color="#10a37f" items={["It assigns IP addresses dynamically to clients.", "It saves time and avoids typing mistakes. Nobody configures each device by hand.", "It is an open standard, so devices from any vendor can use it.", "It hands out more than an address: the subnet mask, default gateway, DNS server, and a lease time."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-amber-200">Four messages: DORA</h3>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-bold text-amber-300">D</span>iscover: the client looks for a server.</li>
                <li><span className="font-bold text-cyan-300">O</span>ffer: the server proposes an address.</li>
                <li><span className="font-bold text-purple-300">R</span>equest: the client accepts the offer.</li>
                <li><span className="font-bold text-emerald-300">A</span>cknowledge: the server confirms the lease.</li>
              </ol>
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Step through DORA</h3>
          <DoraStepper />

          <h3 className="mb-3 mt-8 text-xl font-bold">Lease timeline</h3>
          <LeaseTimeline />

          <Card className="mt-4">
            <h3 className="text-lg font-bold">Other DHCP messages</h3>
            <div className="mt-3"><Table min={520} head={["Message", "Direction", "Purpose"]} rows={dhcpExtra} /></div>
          </Card>
        </section>

        {/* 03 RELAY AND POOL */}
        <section id="relay" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="03 · Hands on" title="DHCP relay agent and pool configuration" description="A router blocks broadcasts, so a remote DHCP server needs a relay. Then you define the pool that the server hands out." />
          <RelayDemo />
          <h3 className="mb-3 mt-8 text-xl font-bold">DHCP pool builder</h3>
          <PoolBuilder />
        </section>

        {/* 04 DNS */}
        <section id="dns" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="04 · Names" title="DNS: Domain Name System" description="A Layer 7 service that resolves hostnames to IP addresses. It uses port 53 over both UDP and TCP." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-cyan-300">Types of domain</h3>
              <Bullets color="#22d3ee" items={["Generic domains: .com, .org, .edu", "Country domains: .uk, .fr, .ca, .in"]} />
              <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">Try .com and .uk in the simulator below to see how it classifies them.</p>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">UDP and TCP on port 53</h3>
              <Bullets color="#10a37f" items={["UDP carries normal queries, because it is fast.", "TCP carries large answers that do not fit in a UDP reply, and zone transfers between DNS servers.", "Two message types: DNS query and DNS response."]} />
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">The name server hierarchy</h3>
          <div className="grid gap-3 md:grid-cols-3">
            {hierarchy.map((h, i) => (
              <div key={h.t} className="rounded-xl border-2 bg-[#202123] p-5" style={{ borderColor: `${h.c}55` }}>
                <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-zinc-950" style={{ backgroundColor: h.c }}>{i + 1}</span>
                <p className="mt-3 font-bold" style={{ color: h.c }}>{h.t}</p>
                <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">{h.d}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm leading-6 text-[#a1a1aa]">The server that does the work for the client is the <span className="font-semibold text-[#ececf1]">recursive resolver</span>. It walks down this hierarchy and caches the answers.</p>

          <h3 className="mb-3 mt-8 text-xl font-bold">Follow a lookup</h3>
          <DnsSim />

          <h3 className="mb-3 mt-8 text-xl font-bold">Common DNS records</h3>
          <Card>
            <Table min={600} head={["Record", "Meaning", "Example"]} rows={dnsRecords.map((r) => [r[0], r[1], <span key="e" className="font-mono text-xs">{r[2]}</span>])} />
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold">Point a router at a DNS server</h3>
              <div className="mt-3"><Term lines={dnsTerm} /></div>
              <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">ip name-server sets the DNS server the router asks. ip host adds a static name on the router itself.</p>
            </Card>
            <Card>
              <h3 className="text-lg font-bold">Client commands</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {clientCmds.map((c) => (
                  <div key={c.what} className="rounded-xl bg-[#121113] p-4">
                    <p className="text-sm font-bold">{c.what}</p>
                    <div className="mt-2 flex flex-wrap gap-2">{c.cmds.map((x) => <Cmd key={x}>{x}</Cmd>)}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </section>

        {/* 05 TROUBLESHOOTING */}
        <section id="trouble" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="05 · Apply it" title="Troubleshooting and security" description="Most service problems have a clear symptom. Each service also has a well-known attack, and a matching defence." />
          <Card>
            <Table min={680} head={["Symptom", "Likely cause", "What to check"]} rows={trouble} />
          </Card>
          <Card className="mt-4 border-rose-400/30 bg-rose-400/5">
            <p className="text-sm leading-6 text-[#c5c5d2]"><span className="font-bold text-rose-300">Rule one:</span> only test networks you own or have written permission to test.</p>
          </Card>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {threats.map((t) => (
              <Card key={t.t}>
                <h3 className="font-bold" style={{ color: t.c }}>{t.t}</h3>
                <div className="mt-3 border-l-2 border-rose-400 pl-3"><p className="text-xs font-bold text-rose-300">Risk</p><p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{t.risk}</p></div>
                <div className="mt-3 border-l-2 border-emerald-400 pl-3"><p className="text-xs font-bold text-emerald-300">Defence</p><p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{t.fix}</p></div>
              </Card>
            ))}
          </div>
        </section>

        {/* 06 REVISION */}
        <section id="revise" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="06 · Revise" title="Cheat sheet and quick quiz" description="Read this before an exam or an interview. Then test yourself." />
          <div className="overflow-x-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123]">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-4">Topic</th><th className="px-4 py-4">Remember</th></tr></thead>
              <tbody>
                {[
                  ["DHCP", "Open standard, Layer 7, UDP · server 67, client 68"],
                  ["DORA", "Discover, Offer, Request, Acknowledge"],
                  ["Lease timers", "Renew at 50% (unicast) · rebind at 87.5% (broadcast)"],
                  ["Relay agent", "ip helper-address on the client-facing interface"],
                  ["DHCP pool", "ip dhcp pool · network · default-router · dns-server · excluded-address"],
                  ["APIPA", "169.254.0.0/16 when DHCP does not answer"],
                  ["DNS", "Layer 7, port 53, UDP and TCP, hostname to IP"],
                  ["DNS hierarchy", "Root, then TLD, then authoritative"],
                  ["Domains", "Generic (.com, .org, .edu) and country (.uk, .fr, .ca, .in)"],
                  ["Router DNS", "ip name-server 12.1.1.100"],
                ].map((r, i) => (
                  <tr key={i} className="border-t border-[#2d2d30]"><td className="px-4 py-3 font-bold text-[#10a37f]">{r[0]}</td><td className="px-4 py-3 text-[#c5c5d2]">{r[1]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <Card className="mt-5 border-amber-300/20 bg-amber-300/5">
            <h3 className="font-bold text-amber-200">Common mistakes</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#c5c5d2]">
              {mistakes.map((m, i) => <li key={i}>{m}</li>)}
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
                            key={oi}
                            onClick={() => setAnswers({ ...answers, [qi]: oi })}
                            className={`rounded-xl border-2 px-4 py-2.5 text-left text-sm font-semibold transition ${isPicked ? (isRight ? "border-[#10a37f] bg-[#10a37f]/10 text-emerald-200" : "border-rose-400 bg-rose-400/10 text-rose-200") : "border-[#2d2d30] hover:border-[#10a37f]"}`}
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
          <Link href="/networking/routing-switching" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white"><span aria-hidden="true">←</span> Back to routing and switching</Link>
          <div className="text-center md:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-[#8e8ea0]">Up next</p>
            <p className="mt-1 text-sm text-[#c5c5d2]">Module 08: Remote access and security protocols</p>
          </div>
          <Link href="/networking/remote-access" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-6 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Next module <span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </div>
  );
}
