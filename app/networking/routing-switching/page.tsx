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

type Line = [string, string];

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

const staticWays = [
  { t: "Via next-hop", cmd: "ip route 10.1.1.0 255.255.255.0 12.1.1.2", note: "The router looks up 12.1.1.2 in its table to find the exit interface (a recursive lookup). The most common choice on Ethernet." },
  { t: "Via exit interface", cmd: "ip route 10.1.1.0 255.255.255.0 f0/1", note: "Best on point-to-point links. On Ethernet the router has to ARP for every destination, so avoid it there." },
  { t: "Via both", cmd: "ip route 10.1.1.0 255.255.255.0 f0/1 12.1.1.2", note: "Names the interface and the next hop. No recursive lookup, and no ARP for every host." },
];

const adRows = [
  { src: "Directly connected", ad: 0, color: "#34d399" },
  { src: "Static route", ad: 1, color: "#4ade80" },
  { src: "eBGP", ad: 20, color: "#22d3ee" },
  { src: "EIGRP (internal)", ad: 90, color: "#c084fc" },
  { src: "OSPF", ad: 110, color: "#fbbf24" },
  { src: "RIP", ad: 120, color: "#fb923c" },
  { src: "EIGRP (external)", ad: 170, color: "#fb7185" },
  { src: "iBGP", ad: 200, color: "#f43f5e" },
];

type Route = { p: string; len: number; src: string; ad: number; m: number; via: string };
const routes: Route[] = [
  { p: "0.0.0.0", len: 0, src: "Static (default)", ad: 1, m: 0, via: "12.1.1.2" },
  { p: "10.0.0.0", len: 8, src: "OSPF", ad: 110, m: 20, via: "12.1.1.2" },
  { p: "10.1.0.0", len: 16, src: "RIP", ad: 120, m: 2, via: "13.1.1.2" },
  { p: "10.1.1.0", len: 24, src: "EIGRP", ad: 90, m: 3072, via: "14.1.1.2" },
  { p: "10.1.1.0", len: 24, src: "OSPF", ad: 110, m: 30, via: "12.1.1.2" },
  { p: "10.1.1.0", len: 24, src: "RIP", ad: 120, m: 1, via: "13.1.1.2" },
  { p: "10.1.2.0", len: 24, src: "OSPF", ad: 110, m: 20, via: "12.1.1.2" },
  { p: "10.1.2.0", len: 24, src: "OSPF", ad: 110, m: 20, via: "13.1.1.2" },
];
const destChips = [
  { l: "10.1.1.55", note: "AD breaks the tie" },
  { l: "10.1.2.9", note: "Equal cost" },
  { l: "10.1.200.1", note: "Longest prefix" },
  { l: "10.9.9.9", note: "Only a /8" },
  { l: "8.8.8.8", note: "Default route" },
];

type Proto = { id: string; color: string; facts: string[]; cfg: Line[]; verify: string[]; note: string };
const protos: Proto[] = [
  {
    id: "RIP", color: "#fbbf24",
    facts: ["Routing Information Protocol. Open standard, Layer 3, distance vector.", "UDP based, port 520.", "AD 120. Two versions: v1 and v2 (v2 supports VLSM).", "Metric is hop count only. Maximum 15 hops, and 16 means unreachable.", "Sends the full routing table every 30 seconds."],
    cfg: [["R1(config)#", "router rip"], ["R1(config-router)#", "version 2"], ["R1(config-router)#", "network 10.0.0.0"], ["R1(config-router)#", "network 12.0.0.0"], ["R1(config-router)#", "no auto-summary"]],
    verify: ["show ip protocols", "show ip route", "show ip route rip"],
    note: "RIP network statements use the classful network, so 10.1.1.0 becomes 10.0.0.0. Disadvantages: full updates every 30 s, hop count only, and a 15-hop limit.",
  },
  {
    id: "EIGRP", color: "#c084fc",
    facts: ["Enhanced Interior Gateway Routing Protocol, an IGP. Layer 3, advanced distance vector.", "IP protocol number 88. Supports VLSM.", "AD: 90 internal, 170 external, 5 summary.", "Default maximum hop count is 100 (can be raised to 255).", "Metric uses five values: bandwidth (K1), load (K2), delay (K3), reliability (K4), MTU (K5).", "AS number is 16-bit, 1 to 65535. Neighbours must match."],
    cfg: [["R1(config)#", "router eigrp 100"], ["R1(config-router)#", "network 10.1.1.0 0.0.0.255"], ["R1(config-router)#", "network 12.1.1.0 0.0.0.255"], ["R1(config-router)#", "exit"]],
    verify: ["show ip protocols", "show ip route eigrp", "show ip eigrp neighbors"],
    note: "By default only bandwidth and delay are used in the calculation. MTU is carried but not part of it. An AS is a group of devices with the same routing policy under one administrator.",
  },
  {
    id: "OSPF", color: "#34d399",
    facts: ["Open Shortest Path First. Open standard, Layer 3, link-state.", "IP protocol number 89. AD 110.", "Metric is cost = reference bandwidth ÷ interface bandwidth.", "Keeps three tables: neighbour, database (LSDB), and routing.", "Timers: Hello 10 s, Hold (dead) 40 s, Wait 40 s.", "Process ID is 1 to 65535 and only locally significant. Area 0 is the backbone."],
    cfg: [["R1(config)#", "router ospf 100"], ["R1(config-router)#", "network 10.1.1.0 0.0.0.255 area 0"], ["R1(config-router)#", "network 12.1.1.0 0.0.0.255 area 0"], ["R1(config-router)#", "exit"]],
    verify: ["show ip protocols", "show ip route ospf", "show ip ospf neighbor", "show ip ospf database"],
    note: "Routers run Dijkstra's shortest path first algorithm on the link-state database. Messages: Hello, DBD, LSR, LSU, and LSAck. Neighbours must agree on hello and dead timers.",
  },
];

const protoCompare = [
  ["Type", "Distance vector", "Advanced distance vector", "Link-state"],
  ["Transport", "UDP port 520", "IP protocol 88", "IP protocol 89"],
  ["AD", "120", "90 / 170 / 5", "110"],
  ["Metric", "Hop count", "Bandwidth and delay (K values)", "Cost (bandwidth based)"],
  ["Limit", "15 hops", "100 default, 255 max", "No hop limit, uses areas"],
  ["Updates", "Full table every 30 s", "Partial, only on change", "LSAs on change, Hello every 10 s"],
  ["VLSM", "v2 only", "Yes", "Yes"],
];

const redistribute: { t: string; lines: Line[] }[] = [
  { t: "EIGRP into OSPF", lines: [["R1(config)#", "router ospf 100"], ["R1(config-router)#", "redistribute eigrp 300 subnets"], ["R1(config-router)#", "exit"]] },
  { t: "OSPF into EIGRP", lines: [["R1(config)#", "router eigrp 300"], ["R1(config-router)#", "redistribute ospf 100 metric 10000 100 255 1 1500"], ["R1(config-router)#", "exit"]] },
];

const vlanTerm: Line[] = [
  ["SW1(config)#", "vlan 10"], ["SW1(config-vlan)#", "name Sales"], ["SW1(config-vlan)#", "exit"],
  ["SW1(config)#", "interface f0/1"], ["SW1(config-if)#", "switchport mode access"], ["SW1(config-if)#", "switchport access vlan 10"], ["SW1(config-if)#", "end"], ["SW1#", "show vlan brief"],
];
const trunkTerm: Line[] = [
  ["SW1(config)#", "interface f0/24"], ["SW1(config-if)#", "switchport trunk encapsulation dot1q"], ["SW1(config-if)#", "switchport mode trunk"], ["SW1(config-if)#", "end"], ["SW1#", "show interfaces trunk"],
];
const vtpTerm: Line[] = [
  ["SW1(config)#", "vtp mode server"], ["SW1(config)#", "vtp domain Cisco"], ["SW1(config)#", "vtp password 1234"], ["SW1(config)#", "end"], ["SW1#", "show vtp status"],
];
const stpTerm: Line[] = [
  ["SW1#", "show spanning-tree"], ["SW1(config)#", "spanning-tree vlan 1 priority 4096"], ["SW1(config)#", "spanning-tree vlan 1 root primary"],
];
const ecTerms: { t: string; lines: Line[] }[] = [
  { t: "Static (mode on)", lines: [["SW1(config)#", "interface range f0/1 - 4"], ["SW1(config-if-range)#", "channel-group 12 mode on"]] },
  { t: "PAgP (Cisco)", lines: [["SW1(config-if-range)#", "channel-group 12 mode auto"], ["SW2(config-if-range)#", "channel-group 12 mode desirable"], ["SW2(config-if-range)#", "channel-protocol pagp"]] },
  { t: "LACP (open standard)", lines: [["SW1(config-if-range)#", "channel-group 12 mode active"], ["SW2(config-if-range)#", "channel-group 12 mode passive"], ["SW2(config-if-range)#", "channel-protocol lacp"]] },
];
const portSecTerm: Line[] = [
  ["SW1(config)#", "interface f0/1"], ["SW1(config-if)#", "switchport mode access"], ["SW1(config-if)#", "switchport port-security"], ["SW1(config-if)#", "switchport port-security maximum 3"],
  ["SW1(config-if)#", "switchport port-security mac-address sticky"], ["SW1(config-if)#", "switchport port-security violation restrict"], ["SW1#", "show port-security interface f0/1"],
];

const switchSteps = [
  "A device sends traffic. The switch learns that device's source MAC and the port it came from.",
  "If the destination MAC is in the MAC (CAM) table, the switch forwards the frame out of that one port.",
  "If the destination MAC is not in the table, the switch floods the frame out of all other ports in the VLAN.",
  "When the reply comes back, the switch learns that source MAC too and updates the table.",
];

const stpStates = [
  ["Disabled", "No", "No", "Port is down or line protocol is down"],
  ["Blocking", "No", "No", "Up to 20 s (max age)"],
  ["Listening", "No", "No", "15 s. Election of roles happens here"],
  ["Learning", "No", "Yes", "15 s. Builds the MAC table"],
  ["Forwarding", "Yes", "Yes", "Port sends and receives data"],
];
const stpVersions = [
  ["CST", "One tree for all VLANs (IEEE 802.1D)"],
  ["PVST", "One tree per VLAN, Cisco, ISL only"],
  ["PVST+", "One tree per VLAN, supports 802.1Q. Cisco default"],
  ["RSTP", "Rapid STP (802.1w), converges in seconds"],
  ["RPVST+", "Rapid STP per VLAN, Cisco"],
  ["MST", "Maps groups of VLANs to a few trees (802.1s)"],
];
const stpCost = [["10 Mbps", "100"], ["100 Mbps", "19"], ["1 Gbps", "4"], ["10 Gbps", "2"]];

const vtpModes = [
  ["Server", "Yes", "Yes", "Yes", "Default on most Cisco switches"],
  ["Client", "No", "Yes", "Yes", "Takes VLANs from the server"],
  ["Transparent", "Local only", "Relays, does not update itself", "Yes (vlan.dat)", "Independent of the VTP domain"],
];

const mistakes = [
  "Longest prefix beats AD. A /24 learned from RIP wins over a /16 learned from OSPF. AD only decides between routes for the same prefix.",
  "AD compares different sources. Metric compares routes of the same protocol. Never compare the metrics of two different protocols.",
  "Valid VLAN IDs are 1 to 4094. IDs 0 and 4095 are reserved. VLANs 1, 1002 to 1005 exist by default and cannot be deleted.",
  "Creating a VLAN does not divide the broadcast domain. You must also assign ports to it.",
  "RIP network statements use the classful network. EIGRP and OSPF use a wildcard mask.",
  "Dynamic auto with dynamic auto does not form a trunk. Both sides wait for the other.",
  "A VTP switch with a higher revision number overwrites the VLAN database of the others. Reset the revision number before you connect a switch.",
  "EtherChannel sides need matching speed, duplex, and VLAN or trunk settings. PAgP cannot bundle with LACP, and mode on cannot bundle with a negotiating mode.",
  "Port security violation mode protect drops frames silently, with no log. Prefer restrict or shutdown so you can see attacks.",
];

const quiz = [
  { q: "A router has 10.1.1.0/24 (RIP) and 10.1.0.0/16 (OSPF). Which route carries traffic to 10.1.1.9?", options: ["The OSPF /16, because its AD is lower", "The RIP /24, because it is the longest prefix", "Both, with load balancing"], answer: 1, why: "Longest prefix match is checked first. AD only decides between routes for the same prefix." },
  { q: "What is the default AD of OSPF?", options: ["90", "110", "120"], answer: 1, why: "EIGRP internal is 90, OSPF is 110, and RIP is 120." },
  { q: "Which route type is a backup that appears only when the primary fails?", options: ["Default route", "Floating static route", "Symmetric route"], answer: 1, why: "A floating static route is given a higher AD than the primary, so it stays hidden until the primary disappears." },
  { q: "Which pair of DTP modes will NOT form a trunk?", options: ["Dynamic auto and dynamic desirable", "Dynamic auto and dynamic auto", "Trunk and dynamic auto"], answer: 1, why: "Auto never starts negotiation. Two auto ports wait for each other forever." },
  { q: "How is the STP root bridge chosen?", options: ["Highest MAC address", "Lowest priority, then lowest base MAC", "The oldest switch"], answer: 1, why: "The lowest bridge ID wins. That is the lowest priority first, then the lowest base MAC as the tie-break." },
  { q: "Which EtherChannel mode pair will bundle?", options: ["LACP active and passive", "PAgP auto and auto", "LACP passive and passive"], answer: 0, why: "At least one side must initiate. Active starts LACP, and passive answers." },
  { q: "Which port security violation mode shuts the port down (err-disabled)?", options: ["Protect", "Restrict", "Shutdown"], answer: 2, why: "Shutdown is the default. Protect and restrict drop the frames but keep the port up." },
  { q: "Which routing protocol uses UDP port 520 and a maximum of 15 hops?", options: ["RIP", "EIGRP", "OSPF"], answer: 0, why: "RIP is UDP 520 and uses hop count. 16 hops means unreachable." },
];

const sections = [
  { id: "overview", label: "Overview" },
  { id: "static", label: "Static routing" },
  { id: "selection", label: "Route selection" },
  { id: "dynamic", label: "Dynamic routing" },
  { id: "vlans", label: "VLANs and trunks" },
  { id: "stp", label: "STP" },
  { id: "secure", label: "EtherChannel and security" },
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

function Pick({ options, value, onChange, label }: { options: string[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} aria-pressed={value === o} className={`rounded-lg border-2 px-3 py-1.5 text-sm font-semibold transition ${value === o ? "border-[#10a37f] bg-[#10a37f]/15 text-[#10a37f]" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>{o}</button>
      ))}
    </div>
  );
}

/* ---------- Route picker ---------- */

function RoutePicker() {
  const [text, setText] = useState("10.1.1.55");
  const d = parseV4(text);
  const dn = d ? toNum(d) : 0;

  type Row = Route & { status: string; win: boolean };
  let rows: Row[] = [];
  let winners = 0;
  if (d) {
    const matches = routes.filter((r) => {
      const size = 2 ** (32 - r.len);
      return Math.floor(dn / size) === Math.floor(toNum(parseV4(r.p) as number[]) / size);
    });
    const maxLen = Math.max(...matches.map((r) => r.len));
    const s1 = matches.filter((r) => r.len === maxLen);
    const minAd = Math.min(...s1.map((r) => r.ad));
    const s2 = s1.filter((r) => r.ad === minAd);
    const minM = Math.min(...s2.map((r) => r.m));
    rows = matches.map((r) => {
      if (r.len < maxLen) return { ...r, status: "Shorter prefix", win: false };
      if (r.ad > minAd) return { ...r, status: "Higher AD", win: false };
      if (r.m > minM) return { ...r, status: "Higher metric", win: false };
      return { ...r, status: "Selected", win: true };
    });
    winners = rows.filter((r) => r.win).length;
  }

  return (
    <Card className="p-4 md:p-6">
      <p className="text-sm text-[#a1a1aa]">The router holds the routes below. Pick a destination and watch the three checks run in order.</p>
      <div className="mt-3 overflow-x-auto rounded-xl border border-[#2d2d30]">
        <table className="w-full min-w-[520px] border-collapse text-left text-xs">
          <thead className="bg-[#121113] uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-3 py-2">Prefix</th><th className="px-3 py-2">Learned by</th><th className="px-3 py-2">AD</th><th className="px-3 py-2">Metric</th><th className="px-3 py-2">Next hop</th></tr></thead>
          <tbody className="font-mono text-[#c5c5d2]">
            {routes.map((r, i) => (
              <tr key={i} className="border-t border-[#2d2d30]"><td className="px-3 py-2">{r.p}/{r.len}</td><td className="px-3 py-2">{r.src}</td><td className="px-3 py-2">{r.ad}</td><td className="px-3 py-2">{r.m}</td><td className="px-3 py-2">{r.via}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="w-full max-w-xs">
          <span className="text-sm font-bold text-[#ececf1]">Destination IP</span>
          <input value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-invalid={!d} className="mt-2 w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] px-4 py-2.5 font-mono text-sm outline-none focus:border-[#10a37f]" />
        </label>
        <div className="flex flex-wrap gap-2">
          {destChips.map((c) => (
            <button key={c.l} onClick={() => setText(c.l)} className="rounded-lg border border-[#3e3f4b] bg-[#121113] px-3 py-1.5 text-xs font-semibold text-[#c5c5d2] transition hover:border-[#10a37f]">{c.l} <span className="text-[#8e8ea0]">· {c.note}</span></button>
          ))}
        </div>
      </div>

      <div aria-live="polite" className="mt-4">
        {!d ? (
          <p role="alert" className="rounded-xl bg-rose-400/10 p-4 text-sm text-rose-200">Enter a valid IPv4 address, for example 10.1.1.55.</p>
        ) : (
          <>
            <Table
              min={560}
              head={["Matching route", "Learned by", "AD", "Metric", "Result"]}
              rows={rows.map((r) => [
                `${r.p}/${r.len} via ${r.via}`, r.src, String(r.ad), String(r.m),
                <span key="s" className={`font-bold ${r.win ? "text-emerald-300" : "text-rose-300"}`}>{r.status}</span>,
              ])}
            />
            <p className="mt-3 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
              {winners > 1 ? "All three checks tie, so the router performs equal-cost load balancing across these routes." : "One route is left after the checks, so it goes in the routing table."}
            </p>
          </>
        )}
      </div>
    </Card>
  );
}

/* ---------- Floating static demo ---------- */

function FloatingDemo() {
  const [up, setUp] = useState(true);
  const active = up ? "#10a37f" : "#fbbf24";
  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#a1a1aa]">R1 has a primary static route (AD 1) and a floating static route (AD 150) to the same network.</p>
        <button onClick={() => setUp(!up)} className={`rounded-xl px-4 py-2 text-sm font-bold transition ${up ? "bg-rose-400/15 text-rose-200 hover:bg-rose-400/25" : "bg-[#4ade80] text-zinc-950 hover:bg-[#22c55e]"}`}>{up ? "Fail the primary link" : "Restore the primary link"}</button>
      </div>
      <div className="mt-4 rounded-xl bg-[#121113] p-3">
        <svg viewBox="0 0 520 180" role="img" aria-label="Primary and floating static paths from R1 to a network" className="h-auto w-full">
          <line x1="90" y1="90" x2="250" y2="40" stroke={up ? active : "#fb7185"} strokeWidth="3" strokeDasharray={up ? undefined : "6 5"} />
          <line x1="270" y1="40" x2="430" y2="90" stroke={up ? active : "#3e3f4b"} strokeWidth="3" />
          <line x1="90" y1="90" x2="250" y2="140" stroke={up ? "#3e3f4b" : active} strokeWidth="3" strokeDasharray={up ? "6 5" : undefined} />
          <line x1="270" y1="140" x2="430" y2="90" stroke={up ? "#3e3f4b" : active} strokeWidth="3" />
          {[{ x: 60, y: 90, l: "R1" }, { x: 260, y: 40, l: "R2" }, { x: 260, y: 140, l: "R3" }, { x: 460, y: 90, l: "Net" }].map((n) => (
            <g key={n.l}>
              <rect x={n.x - 30} y={n.y - 20} width="60" height="40" rx="10" fill="#202123" stroke="#3e3f4b" />
              <text x={n.x} y={n.y + 5} fill="#ececf1" fontSize="13" fontWeight="800" textAnchor="middle">{n.l}</text>
            </g>
          ))}
          <text x="150" y="52" fill={up ? "#34d399" : "#fb7185"} fontSize="11" fontWeight="700" textAnchor="middle">{up ? "primary, AD 1" : "primary DOWN"}</text>
          <text x="150" y="150" fill={up ? "#8e8ea0" : "#fbbf24"} fontSize="11" fontWeight="700" textAnchor="middle">floating, AD 150</text>
        </svg>
      </div>
      <div aria-live="polite" className="mt-3 grid gap-3 lg:grid-cols-2">
        <Term title="Routing table entry" lines={[["R1#", "show ip route static"], ["", up ? "S  10.1.1.0/24 [1/0] via 12.1.1.2" : "S  10.1.1.0/24 [150/0] via 13.1.1.2"]]} />
        <p className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
          {up ? "The primary route has the lower AD, so the floating route stays hidden." : "The primary route is gone, so the floating route with AD 150 moves into the routing table automatically."}
        </p>
      </div>
      <div className="mt-3"><Term lines={[["R1(config)#", "ip route 10.1.1.0 255.255.255.0 12.1.1.2"], ["R1(config)#", "ip route 10.1.1.0 255.255.255.0 13.1.1.2 150"]]} /></div>
    </Card>
  );
}

/* ---------- VLAN simulator ---------- */

const vlanColors: Record<number, string> = { 1: "#94a3b8", 10: "#34d399", 20: "#22d3ee", 30: "#fbbf24" };

function VlanSim() {
  const [vlans, setVlans] = useState<number[]>([10, 10, 20, 20, 10, 20]);
  const [mode, setMode] = useState<"broadcast" | "unicast">("broadcast");
  const [src, setSrc] = useState(1);
  const [dst, setDst] = useState(2);
  const [res, setRes] = useState<{ got: number[]; note: string } | null>(null);
  const domains = new Set(vlans).size;

  const send = () => {
    const sv = vlans[src - 1];
    if (mode === "broadcast") {
      const got = vlans.map((_, i) => i + 1).filter((n) => n !== src && vlans[n - 1] === sv);
      setRes({ got, note: got.length ? `The broadcast stays inside VLAN ${sv}. Ports in other VLANs never hear it.` : `PC${src} is alone in VLAN ${sv}, so nobody else receives the broadcast.` });
    } else if (src === dst) {
      setRes({ got: [], note: "Pick a different destination." });
    } else if (vlans[dst - 1] === sv) {
      setRes({ got: [dst], note: `Both ports are in VLAN ${sv}, so the switch forwards the frame normally.` });
    } else {
      setRes({ got: [], note: `PC${src} is in VLAN ${sv} and PC${dst} is in VLAN ${vlans[dst - 1]}. A switch never forwards between VLANs. You need a router or Layer 3 switch (inter-VLAN routing).` });
    }
  };

  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pick label="Traffic type" options={["broadcast", "unicast"]} value={mode} onChange={(v) => { setMode(v as "broadcast" | "unicast"); setRes(null); }} />
        <p className="text-sm font-bold text-[#10a37f]">{domains} broadcast {domains === 1 ? "domain" : "domains"}</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {vlans.map((v, i) => {
          const n = i + 1;
          const hit = res?.got.includes(n);
          return (
            <div key={n} className="rounded-xl border-2 p-3" style={{ borderColor: n === src ? "#ececf1" : hit ? vlanColors[v] : "#2d2d30", backgroundColor: hit ? `${vlanColors[v]}26` : "#121113" }}>
              <p className="text-xs font-bold text-[#8e8ea0]">Fa0/{n}</p>
              <p className="mt-0.5 font-bold">PC{n}{n === src ? " · sender" : ""}{hit ? " · received" : ""}</p>
              <label className="mt-2 flex items-center gap-2 text-xs text-[#a1a1aa]">
                VLAN
                <select value={v} onChange={(e) => { const next = [...vlans]; next[i] = Number(e.target.value); setVlans(next); setRes(null); }} aria-label={`VLAN for port ${n}`} className="rounded-md border border-[#3e3f4b] bg-[#202123] px-2 py-1 font-bold outline-none focus:border-[#10a37f]" style={{ color: vlanColors[v] }}>
                  {[1, 10, 20, 30].map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
        <div className="flex items-center gap-2"><span className="text-[#8e8ea0]">From</span>
          {vlans.map((_, i) => <button key={i} onClick={() => { setSrc(i + 1); setRes(null); }} aria-pressed={src === i + 1} className={`rounded-lg border-2 px-2.5 py-1 font-semibold transition ${src === i + 1 ? "border-[#10a37f] bg-[#10a37f]/15 text-[#10a37f]" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>{i + 1}</button>)}
        </div>
        {mode === "unicast" && (
          <div className="flex items-center gap-2"><span className="text-[#8e8ea0]">To</span>
            {vlans.map((_, i) => <button key={i} onClick={() => { setDst(i + 1); setRes(null); }} aria-pressed={dst === i + 1} className={`rounded-lg border-2 px-2.5 py-1 font-semibold transition ${dst === i + 1 ? "border-[#10a37f] bg-[#10a37f]/15 text-[#10a37f]" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>{i + 1}</button>)}
          </div>
        )}
        <button onClick={send} className="rounded-xl bg-[#4ade80] px-5 py-2 font-bold text-zinc-950 transition hover:bg-[#22c55e]">Send frame</button>
      </div>
      <p aria-live="polite" className="mt-4 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">{res ? res.note : "Change a port's VLAN, choose a sender, and press Send frame."}</p>
    </Card>
  );
}

/* ---------- DTP matrix ---------- */

function DtpTool() {
  const modes = ["Access", "Dynamic auto", "Dynamic desirable", "Trunk"];
  const [a, setA] = useState("Dynamic auto");
  const [b, setB] = useState("Dynamic desirable");
  let trunk = false;
  let note = "";
  if (a === "Access" || b === "Access") {
    note = a === "Access" && b === "Access" ? "Both ends are access ports. They carry one VLAN and never trunk." : "An access port never negotiates trunking, so no trunk forms. If the other end is set to trunk, this is a mismatch and VLAN traffic will fail.";
  } else if (a === "Trunk" || b === "Trunk") {
    trunk = true;
    note = "A static trunk end sends DTP frames and agrees, so the other side (auto or desirable) joins the trunk.";
  } else if (a === "Dynamic desirable" || b === "Dynamic desirable") {
    trunk = true;
    note = "Desirable starts the negotiation and the other side answers, so a trunk forms.";
  } else {
    note = "Auto never starts negotiation. Both sides wait for the other, so no trunk forms.";
  }
  return (
    <Card className="p-4 md:p-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div><p className="mb-2 text-sm font-bold">Switch A port</p><Pick label="Switch A mode" options={modes} value={a} onChange={setA} /></div>
        <div><p className="mb-2 text-sm font-bold">Switch B port</p><Pick label="Switch B mode" options={modes} value={b} onChange={setB} /></div>
      </div>
      <div aria-live="polite" className={`mt-4 rounded-xl p-4 ${trunk ? "bg-[#10a37f]/10" : "bg-rose-400/10"}`}>
        <p className={`text-lg font-black ${trunk ? "text-emerald-300" : "text-rose-300"}`}>{trunk ? "Trunk forms" : "No trunk"}</p>
        <p className="mt-1 text-sm leading-6 text-[#c5c5d2]">{note}</p>
      </div>
    </Card>
  );
}

/* ---------- STP election ---------- */

const swMacs = ["0000.0C11.1111", "0000.0C22.2222", "0000.0C33.3333", "0000.0C44.4444"];
const prios = [4096, 8192, 16384, 24576, 32768, 61440];

function StpTool() {
  const [p, setP] = useState<number[]>([32768, 32768, 32768, 32768]);
  let root = 0;
  p.forEach((v, i) => {
    if (v < p[root] || (v === p[root] && swMacs[i] < swMacs[root])) root = i;
  });
  const allEqual = p.every((v) => v === p[0]);
  return (
    <Card className="p-4 md:p-6">
      <p className="text-sm text-[#a1a1aa]">Change a priority. The switch with the lowest bridge ID (priority first, then base MAC) becomes the root bridge.</p>
      <div className="mt-4">
        <Table
          min={520}
          head={["Switch", "Base MAC", "Priority", "Bridge ID", "Role"]}
          rows={p.map((v, i) => [
            `SW${i + 1}`,
            <span key="m" className="font-mono text-xs">{swMacs[i]}</span>,
            <select key="p" value={v} onChange={(e) => { const next = [...p]; next[i] = Number(e.target.value); setP(next); }} aria-label={`Priority for SW${i + 1}`} className="rounded-md border border-[#3e3f4b] bg-[#121113] px-2 py-1 font-mono text-xs outline-none focus:border-[#10a37f]">
              {prios.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>,
            <span key="b" className="font-mono text-xs">{v}:{swMacs[i]}</span>,
            <span key="r" className={`font-bold ${i === root ? "text-emerald-300" : "text-[#8e8ea0]"}`}>{i === root ? "Root bridge" : "Non-root"}</span>,
          ])}
        />
      </div>
      <p aria-live="polite" className="mt-4 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
        SW{root + 1} is the root bridge. {allEqual ? "All priorities are equal, so the lowest base MAC address decides." : "It has the lowest priority."} The root bridge sends a BPDU every 2 seconds.
      </p>
      <button onClick={() => setP([32768, 32768, 32768, 32768])} className="mt-3 rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition hover:border-[#10a37f]">Reset to default (32768)</button>
    </Card>
  );
}

/* ---------- EtherChannel compatibility ---------- */

const ecModes: Record<string, { fam: "static" | "pagp" | "lacp"; init: boolean }> = {
  on: { fam: "static", init: true },
  "auto (PAgP)": { fam: "pagp", init: false },
  "desirable (PAgP)": { fam: "pagp", init: true },
  "active (LACP)": { fam: "lacp", init: true },
  "passive (LACP)": { fam: "lacp", init: false },
};

function EcTool() {
  const names = Object.keys(ecModes);
  const [a, setA] = useState("active (LACP)");
  const [b, setB] = useState("passive (LACP)");
  const ma = ecModes[a];
  const mb = ecModes[b];
  let ok = false;
  let note = "";
  if (ma.fam === "static" || mb.fam === "static") {
    ok = ma.fam === "static" && mb.fam === "static";
    note = ok ? "Both ends are on. The bundle forms with no negotiation, so a wrong setting on one side goes unnoticed." : "Mode on sends no negotiation frames, so it cannot bundle with a negotiating mode.";
  } else if (ma.fam !== mb.fam) {
    note = "PAgP and LACP cannot negotiate with each other. Both sides must use the same protocol.";
  } else if (ma.init || mb.init) {
    ok = true;
    note = "One side starts the negotiation and the other answers, so the port channel forms.";
  } else {
    note = "Both sides only wait. Neither starts negotiation, so no port channel forms.";
  }
  return (
    <Card className="p-4 md:p-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div><p className="mb-2 text-sm font-bold">Switch A</p><Pick label="Switch A EtherChannel mode" options={names} value={a} onChange={setA} /></div>
        <div><p className="mb-2 text-sm font-bold">Switch B</p><Pick label="Switch B EtherChannel mode" options={names} value={b} onChange={setB} /></div>
      </div>
      <div aria-live="polite" className={`mt-4 rounded-xl p-4 ${ok ? "bg-[#10a37f]/10" : "bg-rose-400/10"}`}>
        <p className={`text-lg font-black ${ok ? "text-emerald-300" : "text-rose-300"}`}>{ok ? "Port channel forms" : "No port channel"}</p>
        <p className="mt-1 text-sm leading-6 text-[#c5c5d2]">{note}</p>
        <p className="mt-2 text-xs text-[#8e8ea0]">Speed, duplex, port type, VLAN (or trunk settings), and STP cost must also match on all member ports.</p>
      </div>
    </Card>
  );
}

/* ---------- Port security simulator ---------- */

const devices = [
  { id: "PC-A", mac: "AAAA.0001" },
  { id: "PC-B", mac: "BBBB.0002" },
  { id: "PC-C", mac: "CCCC.0003" },
  { id: "Rogue", mac: "EEEE.0666" },
];

function PortSecSim() {
  const [max, setMax] = useState(2);
  const [mode, setMode] = useState("shutdown");
  const [learned, setLearned] = useState<string[]>([]);
  const [down, setDown] = useState(false);
  const [count, setCount] = useState(0);
  const [log, setLog] = useState<string[]>([]);

  const push = (m: string) => setLog((l) => [m, ...l].slice(0, 5));
  const reset = () => { setLearned([]); setDown(false); setCount(0); setLog([]); };

  const plug = (d: { id: string; mac: string }) => {
    if (down) { push(`${d.id}: port is err-disabled, frame dropped.`); return; }
    if (learned.includes(d.mac)) { push(`${d.id} (${d.mac}): already secure, forwarded.`); return; }
    if (learned.length < max) { setLearned([...learned, d.mac]); push(`${d.id} (${d.mac}): learned as a sticky address, forwarded.`); return; }
    if (mode === "shutdown") { setCount(count + 1); setDown(true); push(`${d.id} (${d.mac}): violation. Port is shut down (err-disabled).`); }
    else if (mode === "restrict") { setCount(count + 1); push(`${d.id} (${d.mac}): violation. Frame dropped, logged, counter +1.`); }
    else push(`${d.id} (${d.mac}): violation. Frame dropped silently. No log, no counter.`);
  };

  return (
    <Card className="p-4 md:p-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-bold">Maximum MAC addresses</p>
          <Pick label="Maximum MAC addresses" options={["1", "2", "3"]} value={String(max)} onChange={(v) => { setMax(Number(v)); reset(); }} />
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Violation mode</p>
          <Pick label="Violation mode" options={["shutdown", "restrict", "protect"]} value={mode} onChange={(v) => { setMode(v); reset(); }} />
        </div>
      </div>
      <p className="mb-2 mt-4 text-sm font-bold">Plug in a device on Fa0/1</p>
      <div className="flex flex-wrap gap-2">
        {devices.map((d) => (
          <button key={d.id} onClick={() => plug(d)} className={`rounded-xl border-2 px-4 py-2 text-sm font-bold transition ${d.id === "Rogue" ? "border-rose-400/60 text-rose-200 hover:bg-rose-400/10" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>{d.id}</button>
        ))}
        <button onClick={reset} className="rounded-xl border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold text-[#c5c5d2] transition hover:border-[#10a37f]">Reset</button>
        {down && <button onClick={() => setDown(false)} className="rounded-xl bg-[#4ade80] px-4 py-2 text-sm font-bold text-zinc-950 transition hover:bg-[#22c55e]">shutdown / no shutdown</button>}
      </div>
      <div aria-live="polite" className="mt-4 grid gap-3 lg:grid-cols-[220px_1fr]">
        <div className="rounded-xl bg-[#121113] p-4 text-xs">
          <p className={`text-sm font-black ${down ? "text-rose-300" : "text-emerald-300"}`}>{down ? "Port: err-disabled" : "Port: up"}</p>
          <p className="mt-2 text-[#a1a1aa]">Secure MACs: {learned.length} of {max}</p>
          <ul className="mt-1 space-y-0.5 font-mono text-[#c5c5d2]">{learned.length === 0 ? <li>none yet</li> : learned.map((m) => <li key={m}>{m}</li>)}</ul>
          <p className="mt-2 text-[#a1a1aa]">Violation count: {count}</p>
        </div>
        <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
          {log.length === 0 ? "Plug in devices to see what the switch does. Once the maximum is reached, the next new MAC causes a violation." : <ul className="space-y-1">{log.map((l, i) => <li key={i} className={i === 0 ? "text-[#ececf1]" : "text-[#8e8ea0]"}>{l}</li>)}</ul>}
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* PAGE                                                                */
/* ------------------------------------------------------------------ */

// Set to false to make the topic nav scroll away with the page instead of sticking.
const STICKY_NAV = true;

export default function RoutingSwitchingPage() {
  const [activeSection, setActiveSection] = useState("overview");
  const [way, setWay] = useState(0);
  const [proto, setProto] = useState("OSPF");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const navRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const pr = protos.find((x) => x.id === proto) ?? protos[2];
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
          <span className="text-[#c5c5d2]">Routing and Switching</span>
        </nav>

        {/* HERO */}
        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Module 06</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">Practical forwarding</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">Routing and Switching</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              How routers move packets between networks and how switches move frames inside one. Static and dynamic routing, VLANs, trunks, STP, EtherChannel, and port security, with simulators to try each idea.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => goToSection("static")} className="rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Start with routing <span aria-hidden="true">→</span></button>
              <button onClick={() => goToSection("vlans")} className="rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#ececf1] transition hover:border-[#10a37f]">Jump to switching</button>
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
          <SectionHeading eyebrow="01 · Core idea" title="Routing moves packets. Switching moves frames." description="Routing forwards packets from one network to another by choosing the best path. Switching forwards frames from one interface to another inside a network." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-cyan-300">Routing</h3>
              <Bullets color="#22d3ee" items={["A process a router follows to forward a packet to another network using the best path.", "Two types: static routing and dynamic routing.", "A routing protocol (RIP, EIGRP, OSPF, BGP) is the set of rules routers use to exchange network information.", "A routed protocol (IPv4, IPv6) is what carries the user traffic from source to destination."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">Switching</h3>
              <Bullets color="#10a37f" items={["A process that forwards a frame from one interface to another.", "A switch is a Layer 2, intelligent, manageable device that connects many end devices.", "It forwards by Layer 2 (MAC) address and keeps a MAC address table, also called the CAM table. Entries can be static or dynamic.", "It also prevents loops (STP), secures ports (port security), and bundles links (EtherChannel)."]} />
            </Card>
          </div>
          <Card className="mt-4">
            <h3 className="text-lg font-bold">Router vs switch</h3>
            <div className="mt-3">
              <Table head={["Feature", "Router", "Switch"]} rows={[["Layer", "Layer 3", "Layer 2"], ["Forwards", "Packets", "Frames"], ["Decides by", "Destination IP and routing table", "Destination MAC and MAC table"], ["Connects", "Different networks", "Devices in one network"], ["Broadcasts", "Stops them", "Floods them inside the VLAN"]]} />
            </div>
          </Card>
          <Card className="mt-4">
            <h3 className="text-lg font-bold">How a switch works</h3>
            <ol className="mt-3 grid gap-3 md:grid-cols-2">
              {switchSteps.map((s, i) => (
                <li key={i} className="flex gap-3 rounded-xl bg-[#121113] p-4">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10a37f] text-xs font-black text-zinc-950">{i + 1}</span>
                  <p className="text-sm leading-6 text-[#c5c5d2]">{s}</p>
                </li>
              ))}
            </ol>
            <div className="mt-3 flex flex-wrap gap-2"><Cmd>show mac address-table</Cmd></div>
          </Card>
        </section>

        {/* 02 STATIC */}
        <section id="static" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="02 · Manual routes" title="Static and default routing" description="The administrator adds routes by hand. Every network that is not directly connected has to be added. It suits small, stable networks." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-emerald-400/30">
              <h3 className="font-bold text-emerald-300">Advantages</h3>
              <Bullets color="#34d399" items={["Low CPU use.", "Simple and good for small networks."]} />
            </Card>
            <Card className="border-rose-400/30">
              <h3 className="font-bold text-rose-300">Disadvantages</h3>
              <Bullets color="#fb7185" items={["High administrative burden.", "Takes a lot of time.", "Not suitable for large networks."]} />
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Three ways to write a static route</h3>
          <Card>
            <Pick label="Static route type" options={staticWays.map((w) => w.t)} value={staticWays[way].t} onChange={(v) => setWay(staticWays.findIndex((w) => w.t === v))} />
            <div className="mt-4"><Term lines={[["R1(config)#", staticWays[way].cmd]]} /></div>
            <p aria-live="polite" className="mt-3 text-sm leading-6 text-[#c5c5d2]">{staticWays[way].note}</p>
            <p className="mt-3 text-xs text-[#8e8ea0]">Format: ip route (network-id) (subnet mask) (exit interface and/or next hop)</p>
          </Card>

          <h3 className="mb-3 mt-8 text-xl font-bold">Floating static route</h3>
          <p className="mb-3 max-w-3xl text-sm leading-6 text-[#a1a1aa]">A floating static route is a backup. It gives path redundancy: if one path goes down, the other enters the routing table automatically. You build it with a higher AD value.</p>
          <FloatingDemo />

          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-amber-200">Default routing</h3>
              <Bullets color="#fbbf24" items={["Advertises only one route for all destination networks (0.0.0.0/0).", "Also called the gateway of last resort.", "Mostly set on the edge router toward the ISP.", "Benefits: low CPU use, a smaller routing table, and it can reach any destination."]} />
              <div className="mt-3"><Term lines={[["R1(config)#", "ip route 0.0.0.0 0.0.0.0 f0/1 12.1.1.2"]]} /></div>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-purple-300">Symmetric vs asymmetric</h3>
              <Bullets color="#c084fc" items={["Symmetric routing: the outgoing and incoming paths are the same.", "Asymmetric routing: the outgoing and incoming paths are different.", "Asymmetric paths can confuse stateful firewalls, which expect to see both directions."]} />
            </Card>
          </div>

          <Card className="mt-4">
            <h3 className="text-lg font-bold">IPv6 static routing</h3>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <Term lines={[["R1(config)#", "ipv6 unicast-routing"], ["R1(config)#", "interface g0/0"], ["R1(config-if)#", "ipv6 address 12:1:1:1::1/64"], ["R1(config-if)#", "no shutdown"], ["R1(config)#", "ipv6 route 30:1:1:1::/64 12:1:1:1::2"]]} />
              <div className="flex flex-wrap content-start gap-2">
                <Cmd>show ipv6 interface brief</Cmd><Cmd>show ipv6 route</Cmd><Cmd>ping 30:1:1:1::1</Cmd>
              </div>
            </div>
            <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">The next hop is the neighbouring router on the link. IPv6 addressing is covered in Module 03.</p>
          </Card>
        </section>

        {/* 03 SELECTION */}
        <section id="selection" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="03 · Best path" title="Route precedence: how the router chooses" description="When several routes could carry a packet, the router runs three checks in order: longest prefix, then AD value, then metric." />
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { n: 1, t: "Longest prefix", d: "The most specific matching route wins. A /24 beats a /16.", c: "#34d399" },
              { n: 2, t: "AD value", d: "Administrative distance shows how trustworthy a route source is. Lower is always preferred.", c: "#22d3ee" },
              { n: 3, t: "Metric", d: "A value the router calculates to reach the destination. The lowest metric is preferred.", c: "#fbbf24" },
            ].map((s) => (
              <Card key={s.n}>
                <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-zinc-950" style={{ backgroundColor: s.c }}>{s.n}</span>
                <h3 className="mt-3 font-bold" style={{ color: s.c }}>{s.t}</h3>
                <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">{s.d}</p>
              </Card>
            ))}
          </div>
          <p className="mt-3 text-sm text-[#a1a1aa]">If all three match, the router performs equal-cost load balancing.</p>

          <h3 className="mb-3 mt-8 text-xl font-bold">Administrative distance</h3>
          <Card>
            <div className="space-y-2.5">
              {adRows.map((r) => (
                <div key={r.src} className="flex items-center gap-3 text-sm">
                  <span className="w-40 shrink-0 font-semibold text-[#c5c5d2]">{r.src}</span>
                  <div className="h-5 flex-1 overflow-hidden rounded-full bg-[#121113]">
                    <div className="h-full rounded-full" style={{ width: `${Math.max((r.ad / 200) * 100, 2)}%`, backgroundColor: r.color }} />
                  </div>
                  <span className="w-10 shrink-0 text-right font-mono font-bold" style={{ color: r.color }}>{r.ad}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-[#8e8ea0]">A shorter bar means a more trusted source. A floating static route sets its AD above the primary route, for example 150, so it only takes over when the primary is gone.</p>
          </Card>

          <h3 className="mb-3 mt-8 text-xl font-bold">Route picker</h3>
          <RoutePicker />
        </section>

        {/* 04 DYNAMIC */}
        <section id="dynamic" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="04 · Automatic routes" title="Dynamic routing: RIP, EIGRP, and OSPF" description="Routing decisions are made automatically. When the network changes, the routing protocol sends update messages so every router learns about it." />
          <Card>
            <Pick label="Routing protocol" options={protos.map((x) => x.id)} value={proto} onChange={setProto} />
            <div aria-live="polite" className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl bg-[#121113] p-5">
                <h3 className="text-lg font-bold" style={{ color: pr.color }}>{pr.id}</h3>
                <Bullets color={pr.color} items={pr.facts} />
                <p className="mt-4 text-sm leading-6 text-[#a1a1aa]">{pr.note}</p>
              </div>
              <div className="space-y-3">
                <Term title="Configure" lines={pr.cfg} />
                <div className="rounded-xl bg-[#121113] p-4">
                  <p className="text-xs font-bold text-[#8e8ea0]">Verify</p>
                  <div className="mt-2 flex flex-wrap gap-2">{pr.verify.map((v) => <Cmd key={v}>{v}</Cmd>)}</div>
                </div>
              </div>
            </div>
          </Card>

          <h3 className="mb-3 mt-8 text-xl font-bold">Side by side</h3>
          <Card>
            <Table head={["Feature", "RIP", "EIGRP", "OSPF"]} min={640} rows={protoCompare} />
            <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">BGP is the fourth protocol in the notes. It runs between autonomous systems (eBGP, AD 20) and inside one (iBGP, AD 200).</p>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">OSPF cost</h3>
              <p className="mt-2 font-mono text-sm text-[#ececf1]">Cost = reference bandwidth ÷ interface bandwidth</p>
              <div className="mt-3"><Table head={["Interface", "Cost (reference 100 Mbps)"]} min={320} rows={[["10 Mbps", "10"], ["100 Mbps", "1"], ["1 Gbps", "1 (rounds up to 1)"]]} /></div>
              <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">Because fast links all round to 1, networks with Gigabit links usually raise the reference bandwidth on every router.</p>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-amber-200">Redistribution</h3>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">Redistribution lets two different routing protocols communicate by sharing routes.</p>
              <div className="mt-3 space-y-3">
                {redistribute.map((r) => <Term key={r.t} title={r.t} lines={r.lines} />)}
              </div>
              <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">EIGRP metric order: bandwidth (Kbps), delay (tens of microseconds), reliability, load, MTU.</p>
            </Card>
          </div>
        </section>

        {/* 05 VLANS */}
        <section id="vlans" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="05 · Switching" title="VLANs, trunks, DTP, and VTP" description="A VLAN breaks one Layer 2 broadcast domain into several by mapping switch ports to virtual networks." />
          <VlanSim />

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">VLAN facts</h3>
              <Bullets color="#10a37f" items={["The VLAN database is saved in flash as vlan.dat.", "VLAN 1 exists on every switch, every port starts in it, and it is the management VLAN.", "Standard VLANs: 1 to 1005 (1 to 1001 usable). VLANs 1, 1002 to 1005 are default and cannot be deleted.", "Extended VLANs: 1006 to 4094. They are stored in the running configuration.", "States: active, inactive, shutdown, and suspend."]} />
            </Card>
            <div className="space-y-4">
              <Term title="Create a VLAN and assign a port" lines={vlanTerm} />
              <p className="text-xs leading-5 text-[#8e8ea0]">If you do not assign ports to the VLAN, the broadcast domain is not divided.</p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold">Switch port vs Layer 3 port</h3>
              <Bullets color="#22d3ee" items={["A switch port has Layer 2 abilities and forwards by Layer 2 address.", "A port set to no switchport loses Layer 2 abilities and becomes a Layer 3 port. You can put an IP address on it.", "A switch port is either an access port or a trunk port."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold">Access vs trunk</h3>
              <div className="mt-3"><Table min={360} head={["", "Access port", "Trunk port"]} rows={[["Connects", "End devices (PC, server, printer)", "Another switch or router"], ["VLANs", "One VLAN only", "Many VLANs, with a tag"], ["Tagging", "Untagged", "Adds an 802.1Q tag"], ["Trunk negotiation", "Always off", "On by default"]]} /></div>
            </Card>
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">DTP trunk negotiation</h3>
          <p className="mb-3 max-w-3xl text-sm leading-6 text-[#a1a1aa]">DTP (Dynamic Trunking Protocol) is Cisco proprietary and Layer 2. It forms trunks dynamically. Hello time is 30 s and hold time is 180 s. Pick a mode for each end.</p>
          <DtpTool />
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <Term title="Static trunk" lines={trunkTerm} />
            <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
              <p className="font-bold text-[#ececf1]">Dynamic modes</p>
              <p className="mt-2">Commands: <Cmd>switchport mode dynamic auto</Cmd> <Cmd>switchport mode dynamic desirable</Cmd></p>
              <p className="mt-2 text-xs text-[#8e8ea0]">Dynamic auto never starts but will negotiate. Desirable starts and negotiates. A static trunk starts and negotiates. A static access port does neither.</p>
            </div>
          </div>

          <Card className="mt-4">
            <h3 className="text-lg font-bold">Trunk encapsulation: ISL vs 802.1Q</h3>
            <div className="mt-3"><Table min={520} head={["Feature", "ISL", "802.1Q (dot1q)"]} rows={[["Standard", "Cisco proprietary", "Open standard"], ["Untagged traffic", "Not supported", "Supported"], ["Native VLAN", "Not supported", "Supported"], ["Layer 2 switch", "Not supported", "The only choice"], ["Multilayer switch", "Supported", "Supported"]]} /></div>
            <p className="mt-3 text-xs text-[#8e8ea0]">By default the tagging encapsulation is negotiated.</p>
          </Card>

          <h3 className="mb-3 mt-8 text-xl font-bold">VTP: VLAN Trunking Protocol</h3>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <Bullets color="#22d3ee" items={["Cisco proprietary, Layer 2, on by default on Cisco switches.", "Spreads VLAN information between switches for centralised VLAN management.", "Needs: a working trunk, the same VTP version, the same domain name, and the same password if one is set.", "Versions 1, 2, and 3. Version 2 adds Token Ring VLAN support."]} />
              <p className="mt-3 rounded-xl bg-amber-300/10 p-3 text-xs leading-5 text-amber-100">Warning: a switch with a higher VTP revision number overwrites the VLANs of the whole domain. Reset the revision number before you connect an old switch.</p>
            </Card>
            <Term title="Configure VTP" lines={vtpTerm} />
          </div>
          <div className="mt-4">
            <Card>
              <Table min={640} head={["Mode", "Create / edit VLANs", "Relays updates", "Stores in flash", "Notes"]} rows={vtpModes} />
              <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">GVRP is a separate open-standard protocol (IEEE) that also transfers VLAN information between switches.</p>
            </Card>
          </div>
        </section>

        {/* 06 STP */}
        <section id="stp" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="06 · Loop prevention" title="STP: Spanning Tree Protocol" description="STP is an open-standard, Layer 2 protocol that prevents switching loops. It is on by default on Cisco switches." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-rose-400/30">
              <h3 className="font-bold text-rose-300">How a Layer 2 loop forms</h3>
              <Bullets color="#fb7185" items={["STP is off and the topology has redundant links.", "All ports are in the forwarding state.", "MAC addresses keep moving between ports (MAC flapping), and the switch treats it as a loop.", "A Layer 2 loop is endless because Layer 2 has no TTL."]} />
            </Card>
            <Card className="border-emerald-400/30">
              <h3 className="font-bold text-emerald-300">How to stop one</h3>
              <Bullets color="#34d399" items={["Static: shut the interface or unplug the backup cable.", "Dynamic: use STP and EtherChannel.", "The root bridge sends a BPDU (Bridge Protocol Data Unit) every 2 seconds. Types: Configuration BPDU and TCN BPDU."]} />
            </Card>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[["Hello", "2 s"], ["Max age", "20 s"], ["Forward delay", "15 s"]].map(([t, v]) => (
              <Card key={t}><p className="text-xs font-bold uppercase tracking-wider text-[#8e8ea0]">{t} time</p><p className="mt-1 text-3xl font-black text-[#10a37f]">{v}</p></Card>
            ))}
          </div>

          <h3 className="mb-3 mt-8 text-xl font-bold">Root bridge election</h3>
          <StpTool />

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold">Port roles and election</h3>
              <Bullets color="#c084fc" items={["Port roles: root port, designated port, and blocked port.", "Root bridge: lowest priority, then lowest base MAC.", "Port election order: lowest root bridge ID, lowest root path cost, lowest sender bridge ID, lowest sender port ID, lowest receiver port ID."]} />
              <div className="mt-3"><Table min={280} head={["Link speed", "STP cost"]} rows={stpCost} /></div>
            </Card>
            <div className="space-y-4">
              <Card>
                <h3 className="text-lg font-bold">Port states</h3>
                <div className="mt-3"><Table min={520} head={["State", "Forwards data", "Learns MACs", "Notes"]} rows={stpStates} /></div>
              </Card>
              <Term title="Verify and tune" lines={stpTerm} />
            </div>
          </div>

          <Card className="mt-4">
            <h3 className="text-lg font-bold">STP versions</h3>
            <div className="mt-3"><Table min={420} head={["Version", "What it does"]} rows={stpVersions} /></div>
          </Card>
        </section>

        {/* 07 ETHERCHANNEL + SECURITY */}
        <section id="secure" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="07 · Links and ports" title="EtherChannel, CDP, and port security" description="Bundle links for speed and redundancy, discover neighbours, and lock down access ports." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">EtherChannel</h3>
              <Bullets color="#10a37f" items={["Bundles several physical links into one logical link called a port channel.", "STP then works on the logical link, so no member port is blocked.", "Why: redundancy of interfaces, and more speed.", "Member ports must match: speed, bandwidth, duplex, port type. Access ports share one VLAN. Trunk ports share encapsulation and native VLAN. STP cost must match."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold">PAgP vs LACP</h3>
              <div className="mt-3"><Table min={400} head={["Feature", "PAgP", "LACP"]} rows={[["Standard", "Cisco proprietary", "Open (IEEE 802.1AX)"], ["Max ports", "8", "16 (8 active, 8 standby)"], ["Backup ports", "No", "Yes"], ["Modes", "Auto, desirable", "Active, passive"]]} /></div>
              <p className="mt-2 text-xs text-[#8e8ea0]">Exam notes also give 64 (PAgP) and 128 (LACP) channels. Real limits depend on the switch model.</p>
            </Card>
          </div>
          <h3 className="mb-3 mt-6 text-xl font-bold">Will these two ends bundle?</h3>
          <EcTool />
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {ecTerms.map((t) => <Term key={t.t} title={t.t} lines={t.lines} />)}
          </div>
          <Card className="mt-4">
            <div className="flex flex-wrap gap-2"><Cmd>show etherchannel</Cmd><Cmd>show etherchannel summary</Cmd><Cmd>errdisable recovery cause channel-misconfig</Cmd><Cmd>errdisable recovery interval 30</Cmd></div>
            <p className="mt-3 text-sm leading-6 text-[#a1a1aa]">A misconfigured port can go into the err-disabled state. The recovery commands bring it back automatically after the interval.</p>
          </Card>

          <h3 className="mb-3 mt-10 text-xl font-bold">CDP: Cisco Discovery Protocol</h3>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <Bullets color="#22d3ee" items={["Cisco proprietary Layer 2 protocol.", "Shares information about directly connected devices, which helps to map the physical topology.", "show cdp neighbors lists: device ID, local interface, hold time, capability, platform, and port ID.", "It is rarely used in real networks because it leaks device details. Admins write an interface description instead, and often run no cdp run."]} />
            </Card>
            <div className="space-y-3">
              <Term lines={[["SW1(config)#", "cdp run"], ["SW1#", "show cdp neighbors"], ["SW1(config)#", "interface f0/1"], ["SW1(config-if)#", "description Link to SW2 f0/2"]]} />
            </div>
          </div>

          <h3 className="mb-3 mt-10 text-xl font-bold">Port security</h3>
          <div className="mb-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <Bullets color="#fb7185" items={["Port security limits which MAC addresses may use a switch port. It must be on an access port.", "Sticky learns MAC addresses dynamically and saves them in the running configuration.", "Maximum sets how many MAC addresses are allowed on the port.", "A violation happens when an extra MAC appears."]} />
            </Card>
            <Card>
              <Table min={440} head={["Violation mode", "Frame", "Log", "Port"]} rows={[["Shutdown (default)", "Dropped", "Yes", "err-disabled"], ["Restrict", "Dropped", "Yes, counter +1", "Stays up"], ["Protect", "Dropped silently", "No", "Stays up"]]} />
            </Card>
          </div>
          <PortSecSim />
          <div className="mt-3"><Term title="Configure" lines={portSecTerm} /></div>
        </section>

        {/* 08 REVISION */}
        <section id="revise" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="08 · Revise" title="Cheat sheet and quick quiz" description="Read this before an exam or an interview. Then test yourself." />
          <div className="overflow-x-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123]">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-4">Topic</th><th className="px-4 py-4">Remember</th></tr></thead>
              <tbody>
                {[
                  ["Route choice", "Longest prefix, then lowest AD, then lowest metric. All equal means load balancing"],
                  ["AD values", "Connected 0 · Static 1 · eBGP 20 · EIGRP 90 · OSPF 110 · RIP 120 · EIGRP ext 170 · iBGP 200"],
                  ["Floating static", "Static route with a higher AD, used as a backup"],
                  ["Default route", "0.0.0.0/0, gateway of last resort, on the ISP-facing edge router"],
                  ["RIP", "UDP 520 · AD 120 · hop count · max 15 · updates every 30 s"],
                  ["EIGRP", "IP protocol 88 · AD 90 · AS number must match · VLSM"],
                  ["OSPF", "IP protocol 89 · AD 110 · cost · Hello 10 s / dead 40 s · area 0"],
                  ["VLAN", "Splits a broadcast domain · access port = one VLAN · trunk = many, tagged"],
                  ["DTP", "Auto + auto = no trunk · desirable starts · access never trunks"],
                  ["STP", "Root bridge = lowest priority then lowest MAC · hello 2 s, max age 20 s, forward delay 15 s"],
                  ["EtherChannel", "Many links, one logical link · PAgP auto/desirable · LACP active/passive"],
                  ["Port security", "Max MACs + sticky · violation: shutdown, restrict, or protect"],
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
          <Link href="/networking/discovery" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white"><span aria-hidden="true">←</span> Back to host discovery</Link>
          <div className="text-center md:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-[#8e8ea0]">Up next</p>
            <p className="mt-1 text-sm text-[#c5c5d2]">Module 07: Network services (DHCP and DNS)</p>
          </div>
          <Link href="/networking/services" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-6 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Next module <span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </div>
  );
}
