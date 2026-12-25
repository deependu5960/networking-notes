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
const v4 = (s: string): number[] => parseV4(s) ?? [0, 0, 0, 0];

type Line = [string, string];

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

const compare = [
  ["Full name", "Telnet (Teletype Network)", "SSH (Secure Shell)"],
  ["Layer", "Layer 7", "Layer 7"],
  ["Transport and port", "TCP 23", "TCP 22"],
  ["Purpose", "Remote access to a network device", "Remote access to a network device"],
  ["Traffic", "Plain text", "Cipher text (encrypted)"],
  ["Server identity", "Not checked", "Checked with a host key"],
  ["Use today", "Closed lab only", "Always, the secure standard"],
];

const telnetReq = [
  "Configure an IP address on every device",
  "Check reachability between the devices",
  "Set a password where you configure Telnet (the VTY lines)",
  "Enter the Telnet configuration commands",
];
const sshReq = [
  "Configure an IP address on every device",
  "Check reachability between the devices",
  "Set a password on the router (enable secret)",
  "Set a host name on the SSH router",
  "Create a username and password",
  "Set a domain name",
  "Generate RSA keys and enter the SSH commands",
];

const sniffTelnet = [
  "User Access Verification",
  "Username: admin",
  "Password: S3cret!",
  "R1>enable",
  "Password: En4ble!",
  "R1#show running-config",
];
const sniffSsh = [
  "9f 3a c1 7e 22 b4 08 d9 51 e0 6c 17 a3 5b 8e 42",
  "d4 0b 77 f1 3c a8 19 e6 90 2d 5f c3 71 0e b9 84",
  "6a e2 c8 35 f7 41 9d 0a b6 58 13 ec 2f 87 d0 74",
  "1c 93 5e a0 7b d6 28 f4 e9 03 b1 6d 4a c5 8f 36",
  "b8 41 0f 7d e3 96 2a c0 54 f9 1b 68 a7 3e d2 8c",
  "27 d9 6e 81 c4 5a f0 13 9b 72 e5 08 bd 4f a6 31",
];

const sshSteps = [
  { t: "TCP connection", d: "The client opens a TCP connection to the server on port 22. This is the normal three-way handshake.", state: "Connecting" },
  { t: "Version exchange", d: "Each side announces the SSH version it supports, such as SSH-2.0. They agree on the highest common version.", state: "Agreeing on a version" },
  { t: "Key exchange", d: "They agree on the encryption methods and use public-key maths to create a shared session key. The key itself is never sent over the wire.", state: "Building the keys" },
  { t: "Server authentication", d: "The server proves who it is with its host key, the RSA key made by crypto key generate rsa. The client shows the fingerprint. You accept it the first time, and any later change triggers a warning.", state: "Checking the server" },
  { t: "User authentication", d: "The user logs in with a username and password (login local) or with an SSH key.", state: "Logging in" },
  { t: "Encrypted session", d: "Every command and every reply is now encrypted with a fast symmetric key. A sniffer sees only cipher text.", state: "Secure tunnel open" },
];

const clientCmds = [
  { what: "Telnet to a router", cmds: ["telnet 10.1.1.1"] },
  { what: "SSH to a router", cmds: ["ssh -l Cisco 23.1.1.3"] },
  { what: "See who is connected", cmds: ["show users"] },
  { what: "Check the SSH server", cmds: ["show ip ssh", "show ssh"] },
];

/* ------- ACL ------- */

type Addr = [string, string];
const ANY: Addr = ["0.0.0.0", "255.255.255.255"];
const host = (ip: string): Addr => [ip, "0.0.0.0"];
type Rule = { a: "permit" | "deny"; proto: "ip" | "tcp" | "udp" | "icmp"; src: Addr; dst: Addr; port?: number };
type AclPreset = { id: string; name: string; kind: "standard" | "extended"; acl: string; rules: Rule[]; iface: string; note: string };

const aclPresets: AclPreset[] = [
  { id: "s1", name: "Standard: block hosts", kind: "standard", acl: "10", iface: "g0/0", note: "Standard ACLs look at the source address only, so place them near the destination.", rules: [{ a: "deny", proto: "ip", src: host("10.1.1.2"), dst: ANY }, { a: "deny", proto: "ip", src: host("10.1.1.3"), dst: ANY }, { a: "permit", proto: "ip", src: ANY, dst: ANY }] },
  { id: "s2", name: "Standard: block a network", kind: "standard", acl: "Craw", iface: "g0/1", note: "The wildcard mask 0.0.0.255 means: match the first three octets, ignore the last.", rules: [{ a: "deny", proto: "ip", src: ["10.1.1.0", "0.0.0.255"], dst: ANY }, { a: "permit", proto: "ip", src: ANY, dst: ANY }] },
  { id: "s3", name: "Standard: forgot permit any", kind: "standard", acl: "10", iface: "g0/0", note: "Every ACL ends with a hidden deny all. Without a permit, everything else is blocked too.", rules: [{ a: "deny", proto: "ip", src: host("10.1.1.2"), dst: ANY }] },
  { id: "e1", name: "Extended: block host to host", kind: "extended", acl: "100", iface: "g0/1", note: "Extended ACLs look at source, destination, protocol, and port, so place them near the source.", rules: [{ a: "deny", proto: "ip", src: host("10.1.1.2"), dst: host("30.1.1.3") }, { a: "permit", proto: "ip", src: ANY, dst: ANY }] },
  { id: "e2", name: "Extended: block Telnet", kind: "extended", acl: "101", iface: "g0/0", note: "Only TCP port 23 from this host to that server is blocked. Everything else is allowed.", rules: [{ a: "deny", proto: "tcp", src: host("10.1.1.2"), dst: host("23.1.1.3"), port: 23 }, { a: "permit", proto: "ip", src: ANY, dst: ANY }] },
];

const pktChips = [
  { l: "10.1.1.2 to 23.1.1.3 Telnet", s: "10.1.1.2", d: "23.1.1.3", p: "tcp", port: "23" },
  { l: "10.1.1.2 to 23.1.1.3 web", s: "10.1.1.2", d: "23.1.1.3", p: "tcp", port: "80" },
  { l: "10.1.1.3 to 30.1.1.3 ping", s: "10.1.1.3", d: "30.1.1.3", p: "icmp", port: "0" },
  { l: "10.1.1.9 to 23.1.1.3 Telnet", s: "10.1.1.9", d: "23.1.1.3", p: "tcp", port: "23" },
];

function addrText(a: Addr) {
  if (a[1] === "0.0.0.0") return `host ${a[0]}`;
  if (a[1] === "255.255.255.255") return "any";
  return `${a[0]} ${a[1]}`;
}
function ruleText(r: Rule, kind: "standard" | "extended") {
  if (kind === "standard") return `${r.a} ${addrText(r.src)}`;
  return `${r.a} ${r.proto} ${addrText(r.src)} ${addrText(r.dst)}${r.port !== undefined ? ` eq ${r.port}` : ""}`;
}
function addrMatch(ip: number[], a: Addr) {
  const r = v4(a[0]);
  const w = v4(a[1]);
  return ip.every((o, i) => ((o ^ r[i]) & (255 - w[i])) === 0);
}

/* ------- NAT ------- */

type NatType = "Static NAT" | "Dynamic NAT" | "PAT";
const natHosts = ["10.1.1.2", "10.1.1.3", "10.1.1.4", "10.1.1.5"];
const dynPool = ["12.1.1.3", "12.1.1.4", "12.1.1.5"];
type NatEntry = { local: string; global: string; kind: string };

const natInfo: Record<NatType, { color: string; facts: string[]; cfg: Line[] }> = {
  "Static NAT": {
    color: "#34d399",
    facts: ["One-to-one mapping.", "Keeps a permanent entry in the NAT table.", "Mainly used for servers that must be reachable from outside."],
    cfg: [["R1(config)#", "interface f0/1"], ["R1(config-if)#", "ip nat inside"], ["R1(config-if)#", "interface f0/2"], ["R1(config-if)#", "ip nat outside"], ["R1(config-if)#", "exit"], ["R1(config)#", "ip nat inside source static 10.1.1.2 12.1.1.100"]],
  },
  "Dynamic NAT": {
    color: "#22d3ee",
    facts: ["Many-to-many mapping from a pool of public addresses.", "Keeps temporary entries in the NAT table.", "Used for LAN users. When the pool is empty, new users fail."],
    cfg: [["R1(config)#", "interface f0/0"], ["R1(config-if)#", "ip nat inside"], ["R1(config-if)#", "interface f0/1"], ["R1(config-if)#", "ip nat outside"], ["R1(config-if)#", "exit"], ["R1(config)#", "ip access-list standard 1"], ["R1(config-std-nacl)#", "permit 10.1.1.0 0.0.0.255"], ["R1(config-std-nacl)#", "exit"], ["R1(config)#", "ip nat pool Craw 12.1.1.3 12.1.1.5 netmask 255.255.255.0"], ["R1(config)#", "ip nat inside source list 1 pool Craw"]],
  },
  PAT: {
    color: "#fbbf24",
    facts: ["One-to-all: many private hosts share one public IP.", "Port numbers tell the sessions apart.", "Keeps temporary entries. The most common type on home and office routers."],
    cfg: [["R1(config)#", "interface f0/0"], ["R1(config-if)#", "ip nat inside"], ["R1(config-if)#", "interface f0/1"], ["R1(config-if)#", "ip nat outside"], ["R1(config-if)#", "exit"], ["R1(config)#", "access-list 1 permit 10.1.1.0 0.0.0.255"], ["R1(config)#", "ip nat pool Craw 12.1.1.100 12.1.1.100 netmask 255.255.255.0"], ["R1(config)#", "ip nat inside source list 1 pool Craw overload"]],
  },
};

const natTerms = [
  ["Inside local", "The private address of an inside host", "10.1.1.2"],
  ["Inside global", "The public address that stands for that host", "12.1.1.100"],
  ["Outside local / global", "The outside host, usually the same address in both views", "203.0.113.50"],
];

/* ------- Troubleshooting, security, revision ------- */

const trouble = [
  ["Connection timed out", "No route or no reachability, or an ACL blocks port 22 or 23.", "Ping the device, check routes, and check ACLs on the path."],
  ["Connection refused", "The VTY lines do not allow that protocol.", "Check transport input on line vty 0 4."],
  ["Password required, but none set", "The line has login but no password, or there is no enable secret.", "Set a line password, use login local, and set an enable secret."],
  ["% Please define a domain-name first", "crypto key generate rsa needs a host name and a domain name.", "Set hostname and ip domain-name, then generate the keys."],
  ["SSH refused but Telnet works", "No RSA keys, or transport input does not include ssh.", "Check show ip ssh and transport input."],
  ["Host key changed warning", "The device was rebuilt, or someone is in the middle of the connection.", "Verify the new fingerprint by another route before you accept it."],
  ["ACL blocks everything", "Missing permit any (implicit deny), or wrong interface or direction.", "Run show access-lists and show ip interface to check where it is applied."],
  ["Inside hosts cannot reach the Internet", "Wrong inside and outside interfaces, the ACL does not match, or the pool is empty.", "Check show ip nat translations and show ip nat statistics."],
];

const threats = [
  { t: "Telnet sniffing", c: "#fb7185", risk: "Anyone on the path can read the username, password, and every command.", fix: "Disable Telnet. Allow only SSH with transport input ssh." },
  { t: "Weak or default passwords", c: "#fbbf24", risk: "Attackers guess passwords on an open VTY line.", fix: "Use strong passwords, enable secret, and a login lockout such as login block-for." },
  { t: "Management open to everyone", c: "#c084fc", risk: "Any host that can reach the router can try to log in.", fix: "Limit the VTY lines to your admin network with an ACL and access-class." },
  { t: "Old SSH version", c: "#22d3ee", risk: "SSH version 1 has known weaknesses.", fix: "Set ip ssh version 2 and use RSA keys of 2048 bits or more." },
];

const vtyLockTerm: Line[] = [
  ["R1(config)#", "access-list 5 permit 10.1.1.0 0.0.0.255"],
  ["R1(config)#", "line vty 0 4"],
  ["R1(config-line)#", "access-class 5 in"],
  ["R1(config-line)#", "transport input ssh"],
];

const mistakes = [
  "Telnet sends the username and password in plain text. Use it in a closed lab only. Use SSH everywhere else.",
  "crypto key generate rsa fails until the router has a host name and a domain name.",
  "Use enable secret, not enable password. The secret is stored as a hash, while the password is readable in the configuration.",
  "In the Cisco command the login-name flag is a lowercase L: ssh -l Cisco 23.1.1.3. A capital L means something else on other systems.",
  "Every ACL ends with a hidden deny all. If you only write deny lines, add permit any or all other traffic is blocked.",
  "ACLs are read top to bottom and the first match wins. Put the most specific rules first.",
  "Place standard ACLs near the destination and extended ACLs near the source.",
  "A wildcard mask is the inverse of a subnet mask. A host is 0.0.0.0, and any is 255.255.255.255.",
  "in and out are from the router's point of view: in means traffic entering that interface.",
  "The ACL used by NAT only selects which addresses to translate. It does not block traffic.",
  "NAT hides private addresses but is not a firewall. Keep your ACLs and firewall rules as well.",
];

const quiz = [
  { q: "Which port and transport does Telnet use?", options: ["TCP 22", "TCP 23", "UDP 23"], answer: 1, why: "Telnet is TCP port 23 and it sends everything in plain text." },
  { q: "Which port does SSH use?", options: ["22", "23", "443"], answer: 0, why: "SSH is TCP port 22. Its messages are sent as cipher text." },
  { q: "What must a router have before you run crypto key generate rsa?", options: ["A default route", "A host name and a domain name", "A DHCP pool"], answer: 1, why: "The key name is built from the host name and domain name, so both are required." },
  { q: "What do transport input ssh and login local do on the VTY lines?", options: ["Allow only SSH and use the local username list", "Allow Telnet and SSH with one shared password", "Turn off remote access"], answer: 0, why: "transport input ssh limits the lines to SSH, and login local checks the username and password you created." },
  { q: "What does a standard ACL filter on?", options: ["Source IP address only", "Source and destination IP", "Port numbers"], answer: 0, why: "Standard ACLs use the source address only (numbers 1 to 99). Extended ACLs also use destination and ports." },
  { q: "What is at the end of every ACL?", options: ["A permit any", "An implicit deny all", "Nothing"], answer: 1, why: "Traffic that matches no rule is denied by an invisible deny at the end." },
  { q: "Which extended ACL number range is valid?", options: ["1 to 99", "100 to 199", "200 to 299"], answer: 1, why: "Extended ACLs use 100 to 199 and 2000 to 2699." },
  { q: "Which NAT type lets many private hosts share one public IP address?", options: ["Static NAT", "Dynamic NAT", "PAT"], answer: 2, why: "PAT (overload) uses port numbers to tell the sessions apart." },
  { q: "Which NAT type is a permanent one-to-one mapping, often for a server?", options: ["Static NAT", "Dynamic NAT", "PAT"], answer: 0, why: "Static NAT keeps a permanent entry, so the server is always reachable at the same public address." },
];

const sections = [
  { id: "overview", label: "Overview" },
  { id: "remote", label: "Telnet vs SSH" },
  { id: "setup", label: "Setup" },
  { id: "acl", label: "ACL" },
  { id: "nat", label: "NAT" },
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

function Pick({ options, value, onChange, label }: { options: string[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} aria-pressed={value === o} className={`rounded-lg border-2 px-3 py-1.5 text-sm font-semibold transition ${value === o ? "border-[#10a37f] bg-[#10a37f]/15 text-[#10a37f]" : "border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>{o}</button>
      ))}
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

/* ---------- Sniffer view ---------- */

function Sniffer() {
  const [proto, setProto] = useState("Telnet");
  const tel = proto === "Telnet";
  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pick label="Protocol" options={["Telnet", "SSH"]} value={proto} onChange={setProto} />
        <span className="rounded-md border border-[#3e3f4b] bg-[#121113] px-2 py-1 font-mono text-xs text-[#c5c5d2]">{tel ? "TCP port 23" : "TCP port 22"}</span>
      </div>
      <p className="mt-3 text-sm text-[#a1a1aa]">The same login, captured by an attacker who sits on the path with a packet sniffer. The data below is made up for the demo.</p>
      <div aria-live="polite" className="mt-3 overflow-x-auto rounded-xl border border-[#2d2d30] bg-[#0b0b0c] p-4">
        <p className="mb-2 text-xs font-bold text-[#8e8ea0]">Packet capture: payload of the session</p>
        <pre className={`font-mono text-xs leading-6 sm:text-sm ${tel ? "text-rose-300" : "text-[#8e8ea0]"}`}>
          {(tel ? sniffTelnet : sniffSsh).map((l, i) => <div key={i}>{l}</div>)}
        </pre>
      </div>
      <p className={`mt-3 rounded-xl p-4 text-sm leading-6 ${tel ? "bg-rose-400/10 text-rose-100" : "bg-[#10a37f]/10 text-emerald-100"}`}>
        {tel
          ? "Telnet sends everything in plain text. The attacker reads the username, both passwords, and every command. This is why Telnet is only for closed labs."
          : "SSH encrypts the whole session. The attacker sees only cipher text and learns nothing about the login or the commands."}
      </p>
    </Card>
  );
}

/* ---------- SSH stepper ---------- */

function SshStepper() {
  const [idx, setIdx] = useState(0);
  const s = sshSteps[idx];
  const secure = idx === 5;
  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <StepDots count={sshSteps.length} idx={idx} onSelect={setIdx} label="SSH step" />
        <p className="text-sm font-bold text-[#ececf1]">{s.t}</p>
      </div>
      <div className="mt-4 rounded-xl bg-[#121113] p-3">
        <svg viewBox="0 0 560 120" role="img" aria-label="SSH client and server connection state" className="h-auto w-full">
          <line x1="130" y1="60" x2="430" y2="60" stroke={idx === 0 ? "#3e3f4b" : secure ? "#10a37f" : "#fbbf24"} strokeWidth={secure ? 8 : 3} strokeDasharray={idx === 0 ? "6 5" : undefined} strokeLinecap="round" />
          {secure && <text x="280" y="44" fill="#34d399" fontSize="12" fontWeight="800" textAnchor="middle">encrypted tunnel</text>}
          {!secure && <text x="280" y="44" fill="#a1a1aa" fontSize="11" fontWeight="700" textAnchor="middle">{s.state}</text>}
          {[{ x: 70, l: "Client" }, { x: 490, l: "SSH server" }].map((n) => (
            <g key={n.l}>
              <rect x={n.x - 60} y="35" width="120" height="50" rx="11" fill="#202123" stroke="#3e3f4b" strokeWidth="1.5" />
              <text x={n.x} y="65" fill="#ececf1" fontSize="13" fontWeight="800" textAnchor="middle">{n.l}</text>
            </g>
          ))}
        </svg>
      </div>
      <p aria-live="polite" className="mt-3 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">{s.d}</p>
      <div className="mt-4 flex gap-2">
        <button disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition enabled:hover:border-[#10a37f] disabled:opacity-30">← Previous</button>
        <button disabled={idx === sshSteps.length - 1} onClick={() => setIdx(idx + 1)} className="rounded-lg bg-[#4ade80] px-4 py-2 text-sm font-bold text-zinc-950 transition enabled:hover:bg-[#22c55e] disabled:opacity-30">Next step →</button>
        <button onClick={() => setIdx(0)} className="rounded-lg border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition hover:border-[#10a37f]">Reset</button>
      </div>
    </Card>
  );
}

/* ---------- Requirement checklist ---------- */

function Checklist({ title, items, color }: { title: string; items: string[]; color: string }) {
  const [done, setDone] = useState<boolean[]>(() => items.map(() => false));
  const count = done.filter(Boolean).length;
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold" style={{ color }}>{title}</h3>
        <span className="text-xs font-bold text-[#8e8ea0]">{count} of {items.length}</span>
      </div>
      <ol className="mt-3 space-y-2">
        {items.map((it, i) => (
          <li key={i}>
            <button onClick={() => setDone(done.map((d, j) => (j === i ? !d : d)))} aria-pressed={done[i]} className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left text-sm leading-6 transition ${done[i] ? "border-[#10a37f]/60 bg-[#10a37f]/10 text-emerald-100" : "border-[#2d2d30] bg-[#121113] text-[#c5c5d2] hover:border-[#10a37f]"}`}>
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-black ${done[i] ? "bg-[#10a37f] text-zinc-950" : "border border-[#3e3f4b] text-[#8e8ea0]"}`}>{done[i] ? "✓" : i + 1}</span>
              <span>{it}</span>
            </button>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ---------- Config builder ---------- */

function ConfigBuilder() {
  const [mode, setMode] = useState("SSH");
  const [hostName, setHostName] = useState("Cisco-R1");
  const [domain, setDomain] = useState("craw.com");
  const [user, setUser] = useState("Cisco");
  const [pass, setPass] = useState("CCNA");
  const [enable, setEnable] = useState("Craw");
  const [bits, setBits] = useState("2048");

  const ssh = mode === "SSH";
  const errors: string[] = [];
  const warns: string[] = [];
  if (ssh) {
    if (!/^[A-Za-z][A-Za-z0-9-]{0,62}$/.test(hostName)) errors.push("Host name must start with a letter and use only letters, numbers, and dashes.");
    else if (hostName.toLowerCase() === "router") warns.push("The host name is still the default, \"Router\". Change it, or the key name will be generic.");
    if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(domain)) errors.push("Domain name must look like craw.com.");
    if (!/^\S+$/.test(user)) errors.push("Enter a username with no spaces.");
  }
  if (pass.length === 0) errors.push(ssh ? "Enter a password for the user." : "Enter a password for the VTY lines.");
  else if (pass.length < 8) warns.push("This password is short. Use at least 8 characters in real networks.");
  if (enable.length === 0) warns.push("No enable secret. Users who log in remotely cannot reach privileged mode, and the device is less safe.");

  const h = ssh ? hostName : "R1";
  const lines: Line[] = [];
  if (errors.length === 0) {
    if (ssh) {
      lines.push(["Router(config)#", `hostname ${hostName}`]);
      lines.push([`${h}(config)#`, `ip domain-name ${domain}`]);
      lines.push([`${h}(config)#`, `username ${user} secret ${pass}`]);
      if (enable) lines.push([`${h}(config)#`, `enable secret ${enable}`]);
      lines.push([`${h}(config)#`, `crypto key generate rsa modulus ${bits}`]);
      lines.push([`${h}(config)#`, "ip ssh version 2"]);
      lines.push([`${h}(config)#`, "line vty 0 4"]);
      lines.push([`${h}(config-line)#`, "transport input ssh"]);
      lines.push([`${h}(config-line)#`, "login local"]);
      lines.push([`${h}(config-line)#`, "exit"]);
    } else {
      if (enable) lines.push(["R1(config)#", `enable secret ${enable}`]);
      lines.push(["R1(config)#", "line vty 0 4"]);
      lines.push(["R1(config-line)#", `password ${pass}`]);
      lines.push(["R1(config-line)#", "login"]);
      lines.push(["R1(config-line)#", "exit"]);
    }
  }
  const field = "mt-1.5 w-full rounded-lg border-2 border-[#2d2d30] bg-[#121113] px-3 py-2 font-mono text-sm text-[#ececf1] outline-none transition focus:border-[#10a37f]";

  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pick label="Remote access type" options={["SSH", "Telnet"]} value={mode} onChange={setMode} />
        <p className="text-xs text-[#8e8ea0]">Commands appear in the order you must enter them.</p>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ssh && (
          <>
            <label><span className="text-xs font-bold text-[#a1a1aa]">Host name</span><input value={hostName} onChange={(e) => setHostName(e.target.value)} spellCheck={false} className={field} /></label>
            <label><span className="text-xs font-bold text-[#a1a1aa]">Domain name</span><input value={domain} onChange={(e) => setDomain(e.target.value)} spellCheck={false} className={field} /></label>
            <label><span className="text-xs font-bold text-[#a1a1aa]">Username</span><input value={user} onChange={(e) => setUser(e.target.value)} spellCheck={false} className={field} /></label>
          </>
        )}
        <label><span className="text-xs font-bold text-[#a1a1aa]">{ssh ? "User password" : "VTY line password"}</span><input value={pass} onChange={(e) => setPass(e.target.value)} spellCheck={false} className={field} /></label>
        <label><span className="text-xs font-bold text-[#a1a1aa]">Enable secret</span><input value={enable} onChange={(e) => setEnable(e.target.value)} spellCheck={false} className={field} /></label>
        {ssh && (
          <div>
            <span className="text-xs font-bold text-[#a1a1aa]">RSA key size</span>
            <div className="mt-2"><Pick label="RSA key size" options={["1024", "2048", "4096"]} value={bits} onChange={setBits} /></div>
          </div>
        )}
      </div>

      <div aria-live="polite" className="mt-5 space-y-3">
        {errors.length > 0 ? (
          <ul role="alert" className="space-y-1 rounded-xl bg-rose-400/10 p-4 text-sm leading-6 text-rose-200">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
        ) : (
          <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
            <Term title="Generated configuration" lines={lines} />
            <div className="space-y-3">
              <div className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">
                {ssh ? (
                  <>
                    <p><span className="font-bold text-[#ececf1]">Why this order?</span> The host name and domain name must exist before the RSA keys are made.</p>
                    <p className="mt-2"><span className="font-bold text-[#ececf1]">transport input ssh</span> blocks Telnet. <span className="font-bold text-[#ececf1]">login local</span> checks the username you created.</p>
                  </>
                ) : (
                  <p><span className="font-bold text-[#ececf1]">login</span> makes the line ask for the VTY password. Anything typed travels in plain text, so use this in a closed lab only.</p>
                )}
              </div>
              <div className="rounded-xl bg-[#121113] p-4">
                <p className="text-xs font-bold text-[#8e8ea0]">Connect and verify</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Cmd>{ssh ? `ssh -l ${user} 23.1.1.3` : "telnet 10.1.1.1"}</Cmd>
                  <Cmd>show users</Cmd>
                  {ssh && <Cmd>show ip ssh</Cmd>}
                </div>
              </div>
            </div>
          </div>
        )}
        {warns.length > 0 && errors.length === 0 && (
          <ul className="space-y-1 rounded-xl bg-amber-300/10 p-4 text-sm leading-6 text-amber-100">{warns.map((w) => <li key={w}>{w}</li>)}</ul>
        )}
      </div>
    </Card>
  );
}

/* ---------- ACL tester ---------- */

function AclTester() {
  const [pid, setPid] = useState("e2");
  const [srcText, setSrcText] = useState("10.1.1.2");
  const [dstText, setDstText] = useState("23.1.1.3");
  const [proto, setProto] = useState("tcp");
  const [portText, setPortText] = useState("23");

  const p = aclPresets.find((x) => x.id === pid) ?? aclPresets[0];
  const src = parseV4(srcText);
  const dst = parseV4(dstText);
  const port = Number(portText);
  const portOk = proto === "icmp" || (/^\d{1,5}$/.test(portText) && port <= 65535);
  const valid = !!src && !!dst && portOk;

  let hit = -2;
  if (valid && src && dst) {
    hit = -1;
    for (let i = 0; i < p.rules.length; i++) {
      const r = p.rules[i];
      const srcOk = addrMatch(src, r.src);
      let ok = srcOk;
      if (p.kind === "extended") {
        const protoOk = r.proto === "ip" || r.proto === proto;
        const dstOk = addrMatch(dst, r.dst);
        const prt = r.port === undefined || ((proto === "tcp" || proto === "udp") && port === r.port);
        ok = srcOk && protoOk && dstOk && prt;
      }
      if (ok) { hit = i; break; }
    }
  }
  const allowed = hit >= 0 ? p.rules[hit].a === "permit" : false;
  const prompt = p.kind === "standard" ? "R1(config-std-nacl)#" : "R1(config-ext-nacl)#";
  const cfg: Line[] = [
    ["R1(config)#", `ip access-list ${p.kind} ${p.acl}`],
    ...p.rules.map((r): Line => [prompt, ruleText(r, p.kind)]),
    [prompt, "exit"],
    ["R1(config)#", `interface ${p.iface}`],
    ["R1(config-if)#", `ip access-group ${p.acl} in`],
  ];

  const field = "mt-1.5 w-full rounded-lg border-2 border-[#2d2d30] bg-[#121113] px-3 py-2 font-mono text-sm text-[#ececf1] outline-none transition focus:border-[#10a37f]";
  return (
    <Card className="p-4 md:p-6">
      <Pick label="ACL example" options={aclPresets.map((x) => x.name)} value={p.name} onChange={(v) => setPid(aclPresets.find((x) => x.name === v)?.id ?? "e2")} />
      <p className="mt-3 text-sm leading-6 text-[#a1a1aa]">{p.note}</p>
      <div className="mt-3"><Term title="Configuration" lines={cfg} /></div>

      <div className="mt-5 flex flex-wrap gap-2">
        {pktChips.map((c) => (
          <button key={c.l} onClick={() => { setSrcText(c.s); setDstText(c.d); setProto(c.p); setPortText(c.port); }} className="rounded-lg border border-[#3e3f4b] bg-[#121113] px-3 py-1.5 text-xs font-semibold text-[#c5c5d2] transition hover:border-[#10a37f]">{c.l}</button>
        ))}
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-4">
        <label><span className="text-xs font-bold text-[#a1a1aa]">Source IP</span><input value={srcText} onChange={(e) => setSrcText(e.target.value)} spellCheck={false} className={field} /></label>
        <label><span className="text-xs font-bold text-[#a1a1aa]">Destination IP</span><input value={dstText} onChange={(e) => setDstText(e.target.value)} spellCheck={false} className={field} /></label>
        <div><span className="text-xs font-bold text-[#a1a1aa]">Protocol</span><div className="mt-2"><Pick label="Packet protocol" options={["tcp", "udp", "icmp"]} value={proto} onChange={setProto} /></div></div>
        <label><span className="text-xs font-bold text-[#a1a1aa]">Destination port</span><input value={portText} onChange={(e) => setPortText(e.target.value)} disabled={proto === "icmp"} spellCheck={false} className={`${field} disabled:opacity-40`} /></label>
      </div>

      <div aria-live="polite" className="mt-4">
        {!valid ? (
          <p role="alert" className="rounded-xl bg-rose-400/10 p-4 text-sm leading-6 text-rose-200">Enter valid IPv4 addresses and a port from 0 to 65535.</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[440px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-3">#</th><th className="px-4 py-3">Rule</th><th className="px-4 py-3">Result</th></tr></thead>
                <tbody>
                  {p.rules.map((r, i) => (
                    <tr key={i} className={`border-t border-[#2d2d30] ${hit === i ? (allowed ? "bg-[#10a37f]/15" : "bg-rose-400/10") : ""}`}>
                      <td className="px-4 py-3 text-[#8e8ea0]">{i + 1}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#ececf1]">{ruleText(r, p.kind)}</td>
                      <td className="px-4 py-3 text-xs font-bold">{hit === i ? <span className={allowed ? "text-emerald-300" : "text-rose-300"}>Matched first</span> : <span className="text-[#8e8ea0]">{hit >= 0 && i > hit ? "Not reached" : hit === -1 ? "No match" : "No match"}</span>}</td>
                    </tr>
                  ))}
                  <tr className={`border-t border-[#2d2d30] ${hit === -1 ? "bg-rose-400/10" : ""}`}>
                    <td className="px-4 py-3 text-[#8e8ea0]">end</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#8e8ea0]">deny any (implicit, hidden)</td>
                    <td className="px-4 py-3 text-xs font-bold">{hit === -1 ? <span className="text-rose-300">Matched</span> : <span className="text-[#8e8ea0]">Not reached</span>}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className={`mt-3 rounded-xl p-4 text-sm font-bold ${allowed ? "bg-[#10a37f]/10 text-emerald-200" : "bg-rose-400/10 text-rose-200"}`}>
              {allowed ? `Permitted by rule ${hit + 1}.` : hit === -1 ? "Denied by the implicit deny at the end of the ACL." : `Denied by rule ${hit + 1}.`}
            </p>
          </>
        )}
      </div>
    </Card>
  );
}

/* ---------- NAT simulator ---------- */

function NatSim() {
  const [type, setType] = useState<NatType>("PAT");
  const [entries, setEntries] = useState<NatEntry[]>([]);
  const [msg, setMsg] = useState("Pick an inside host to send a packet to the Internet (203.0.113.50).");
  const [count, setCount] = useState(0);
  const info = natInfo[type];

  const start = (t: NatType): NatEntry[] => (t === "Static NAT" ? [{ local: "10.1.1.2", global: "12.1.1.100", kind: "static (permanent)" }] : []);
  const change = (v: string) => {
    const t = v as NatType;
    setType(t);
    setEntries(start(t));
    setCount(0);
    setMsg("Pick an inside host to send a packet to the Internet (203.0.113.50).");
  };
  const reset = () => { setEntries(start(type)); setCount(0); setMsg("Dynamic and PAT entries cleared. Static entries stay."); };

  const send = (h: string) => {
    if (type === "Static NAT") {
      setMsg(h === "10.1.1.2" ? "10.1.1.2 matches the permanent entry and leaves as 12.1.1.100. The same entry also lets outside users reach the server." : `${h} has no static entry. A private address cannot be routed on the Internet, so the packet is not translated and will not get a reply.`);
    } else if (type === "Dynamic NAT") {
      const found = entries.find((e) => e.local === h);
      if (found) setMsg(`${h} already has a temporary entry, so it keeps ${found.global}.`);
      else if (entries.length < dynPool.length) {
        const g = dynPool[entries.length];
        setEntries([...entries, { local: h, global: g, kind: "dynamic (temporary)" }]);
        setMsg(`${h} takes the next free pool address, ${g}. The pool has ${dynPool.length - entries.length - 1} left.`);
      } else setMsg(`The pool of ${dynPool.length} addresses is empty. ${h} cannot be translated until an entry expires. PAT solves this.`);
    } else {
      const lp = 50000 + count;
      const gp = 1024 + count;
      setEntries([...entries, { local: `${h}:${lp}`, global: `12.1.1.100:${gp}`, kind: "PAT (temporary)" }]);
      setCount(count + 1);
      setMsg(`${h} goes out as 12.1.1.100 with port ${gp}. The router uses that port to send the reply back to the right host.`);
    }
  };

  return (
    <Card className="p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pick label="NAT type" options={["Static NAT", "Dynamic NAT", "PAT"]} value={type} onChange={change} />
        <button onClick={reset} className="rounded-lg border-2 border-[#2d2d30] px-3 py-1.5 text-sm font-semibold text-[#c5c5d2] transition hover:border-[#10a37f]">Clear translations</button>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl bg-[#121113] p-5">
          <h3 className="text-lg font-bold" style={{ color: info.color }}>{type}</h3>
          <Bullets color={info.color} items={info.facts} />
        </div>
        <Term title="Configuration" lines={info.cfg} />
      </div>

      <p className="mb-2 mt-5 text-sm font-bold">Send a packet from an inside host</p>
      <div className="flex flex-wrap gap-2">
        {natHosts.map((h) => (
          <button key={h} onClick={() => send(h)} className="rounded-xl border-2 border-[#2d2d30] px-4 py-2 font-mono text-sm font-bold text-[#c5c5d2] transition hover:border-[#10a37f]">{h}</button>
        ))}
      </div>
      <p aria-live="polite" className="mt-3 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">{msg}</p>
      <div className="mt-3">
        <Table
          min={520}
          head={["Inside local", "Inside global", "Type"]}
          rows={entries.length === 0 ? [["No translations yet", "", ""]] : entries.map((e) => [<span key="l" className="font-mono text-xs">{e.local}</span>, <span key="g" className="font-mono text-xs text-[#10a37f]">{e.global}</span>, e.kind])}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-2"><Cmd>show ip nat translations</Cmd><Cmd>show ip nat statistics</Cmd><Cmd>clear ip nat translation *</Cmd></div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* PAGE                                                                */
/* ------------------------------------------------------------------ */

// Set to false to make the topic nav scroll away with the page instead of sticking.
const STICKY_NAV = true;

export default function RemoteAccessPage() {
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
          <span className="text-[#c5c5d2]">Remote Access and Security</span>
        </nav>

        {/* HERO */}
        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Module 08</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">Terminal access</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">Remote Access and Security Protocols</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              Control routers and switches from a terminal, and learn why SSH replaced Telnet. Then protect the network with access control lists and share public addresses with NAT.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => goToSection("remote")} className="rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Telnet vs SSH <span aria-hidden="true">→</span></button>
              <button onClick={() => goToSection("acl")} className="rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#ececf1] transition hover:border-[#10a37f]">Jump to ACL and NAT</button>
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
          <SectionHeading eyebrow="01 · Core idea" title="Managing devices from a distance" description="You rarely sit next to a router. Remote access lets you open its command line over the network. The risk is that anyone on the path may be listening." />
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <h3 className="text-lg font-bold text-rose-300">Telnet</h3>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">Gives remote terminal access, but everything travels as plain text.</p>
              <div className="mt-3"><Cmd>TCP 23</Cmd></div>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">SSH</h3>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">The same access, but every message is sent as cipher text.</p>
              <div className="mt-3"><Cmd>TCP 22</Cmd></div>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-amber-200">ACL and NAT</h3>
              <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">ACLs control which traffic may pass. NAT lets private networks reach the Internet.</p>
              <div className="mt-3 flex flex-wrap gap-2"><Cmd>access-list</Cmd><Cmd>ip nat</Cmd></div>
            </Card>
          </div>
          <Card className="mt-4">
            <h3 className="text-lg font-bold">Telnet and SSH at a glance</h3>
            <div className="mt-3"><Table head={["", "Telnet", "SSH"]} rows={compare} /></div>
          </Card>
        </section>

        {/* 02 TELNET VS SSH */}
        <section id="remote" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="02 · Compare" title="Telnet vs SSH" description="Both are Layer 7, TCP-based protocols for remote access to a network device. Only one of them protects your passwords." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-rose-400/30">
              <h3 className="text-lg font-bold text-rose-300">Telnet</h3>
              <Bullets color="#fb7185" items={["Layer 7 protocol, TCP port 23.", "Used to take remote access of a network device.", "Communication is in plain text, so anyone on the path can read it, for example with Wireshark."]} />
            </Card>
            <Card className="border-emerald-400/30">
              <h3 className="text-lg font-bold text-emerald-300">SSH (Secure Shell)</h3>
              <Bullets color="#34d399" items={["Layer 7 protocol, TCP port 22.", "Used to take remote access of a network device.", "Secure because messages are forwarded as cipher text."]} />
            </Card>
          </div>
          <h3 className="mb-3 mt-8 text-xl font-bold">What an attacker sees</h3>
          <Sniffer />
          <h3 className="mb-3 mt-8 text-xl font-bold">How an SSH connection starts</h3>
          <SshStepper />
        </section>

        {/* 03 SETUP */}
        <section id="setup" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="03 · Hands on" title="Configure Telnet and SSH" description="Work through the requirements in order, then build the commands for your own device names." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Checklist title="Requirements to enable Telnet" items={telnetReq} color="#fb7185" />
            <Checklist title="Requirements to enable SSH" items={sshReq} color="#34d399" />
          </div>
          <h3 className="mb-3 mt-8 text-xl font-bold">Configuration builder</h3>
          <ConfigBuilder />
          <Card className="mt-4">
            <h3 className="text-lg font-bold">Taking remote access</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {clientCmds.map((c) => (
                <div key={c.what} className="rounded-xl bg-[#121113] p-4">
                  <p className="text-sm font-bold">{c.what}</p>
                  <div className="mt-2 flex flex-wrap gap-2">{c.cmds.map((x) => <Cmd key={x}>{x}</Cmd>)}</div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">Use enable secret instead of enable password. The secret is stored as a hash, so it cannot be read from the configuration.</p>
          </Card>
        </section>

        {/* 04 ACL */}
        <section id="acl" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="04 · Traffic control" title="ACL: Access Control List" description="An ACL controls the incoming and outgoing traffic of a network. A router reads it from top to bottom and stops at the first match." />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">Standard ACL</h3>
              <Bullets color="#10a37f" items={["Filters on the source IP address only (source-based).", "Placed near the destination.", "Numbers 1 to 99, or a name.", "Syntax: permit or deny, then a network or host, then a wildcard mask."]} />
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-cyan-300">Extended ACL</h3>
              <Bullets color="#22d3ee" items={["Filters on source IP, destination IP, protocol, and port.", "Placed near the source.", "Numbers 100 to 199 and 2000 to 2699, or a name.", "Syntax: action, protocol, source and wildcard, destination and wildcard, port."]} />
            </Card>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold">Five steps to apply an ACL</h3>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-bold text-[#ececf1]">1.</span> Create the ACL with a number or a name.</li>
                <li><span className="font-bold text-[#ececf1]">2.</span> Add the rules, most specific first.</li>
                <li><span className="font-bold text-[#ececf1]">3.</span> End with a permit if you only wrote deny rules.</li>
                <li><span className="font-bold text-[#ececf1]">4.</span> Go to the interface.</li>
                <li><span className="font-bold text-[#ececf1]">5.</span> Apply it with ip access-group, and choose in or out.</li>
              </ol>
            </Card>
            <Card>
              <h3 className="text-lg font-bold">Direction</h3>
              <Bullets color="#fbbf24" items={["In: filters traffic as it enters the interface.", "Out: filters traffic as it leaves the interface.", "Both are from the router's point of view.", "You can apply one ACL per interface, per direction, per protocol."]} />
              <div className="mt-3 flex flex-wrap gap-2"><Cmd>show access-lists</Cmd><Cmd>show ip interface g0/0</Cmd></div>
            </Card>
          </div>
          <h3 className="mb-3 mt-8 text-xl font-bold">ACL tester</h3>
          <AclTester />
          <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">A wildcard mask is the inverse of a subnet mask: 0 means must match and 1 means ignore. See Module 03 for the wildcard mask.</p>
        </section>

        {/* 05 NAT */}
        <section id="nat" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="05 · Address translation" title="NAT: Network Address Translation" description="The main job of NAT is to connect a private IP network to the Internet by translating private addresses into public ones. There are three types." />
          <NatSim />
          <Card className="mt-4">
            <h3 className="text-lg font-bold">NAT address names</h3>
            <div className="mt-3"><Table min={560} head={["Term", "Meaning", "Example"]} rows={natTerms.map((r) => [r[0], r[1], <span key="e" className="font-mono text-xs">{r[2]}</span>])} /></div>
            <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">Every NAT setup needs one interface marked ip nat inside and one marked ip nat outside. The ACL in a NAT rule only selects which addresses to translate. It does not block traffic. PAT can also use the outside interface address: ip nat inside source list 1 interface f0/1 overload.</p>
          </Card>
        </section>

        {/* 06 TROUBLESHOOTING */}
        <section id="trouble" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="06 · Apply it" title="Troubleshooting and security" description="Match the message or symptom to its likely cause. Then lock the management lines down." />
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
          <Card className="mt-4">
            <h3 className="text-lg font-bold">Lock the VTY lines to your admin network</h3>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <Term lines={vtyLockTerm} />
              <p className="rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#c5c5d2]">Only hosts in 10.1.1.0/24 can open a VTY session, and only over SSH. Everyone else is refused before they can even try a password. This combines an ACL with the remote access setup from this module.</p>
            </div>
          </Card>
        </section>

        {/* 07 REVISION */}
        <section id="revise" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="07 · Revise" title="Cheat sheet and quick quiz" description="Read this before an exam or an interview. Then test yourself." />
          <div className="overflow-x-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123]">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-4">Topic</th><th className="px-4 py-4">Remember</th></tr></thead>
              <tbody>
                {[
                  ["Telnet", "Layer 7, TCP 23, plain text. Needs line vty, password, and login"],
                  ["SSH", "Layer 7, TCP 22, cipher text. Needs host name, domain name, user, RSA keys"],
                  ["SSH commands", "crypto key generate rsa · transport input ssh · login local"],
                  ["Remote login", "telnet 10.1.1.1 · ssh -l Cisco 23.1.1.3 · show users"],
                  ["Standard ACL", "Source only · 1 to 99 · near the destination"],
                  ["Extended ACL", "Source, destination, protocol, port · 100 to 199, 2000 to 2699 · near the source"],
                  ["ACL rules", "Top to bottom, first match wins, implicit deny at the end"],
                  ["Apply an ACL", "interface · ip access-group (name or number) in or out"],
                  ["Static NAT", "One-to-one, permanent entry, for servers"],
                  ["Dynamic NAT", "Many-to-many from a pool, temporary entries"],
                  ["PAT", "Many hosts share one public IP, uses ports, overload keyword"],
                  ["NAT check", "show ip nat translations"],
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
          <Link href="/networking/services" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white"><span aria-hidden="true">←</span> Back to network services</Link>
          <div className="text-center md:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-[#8e8ea0]">Final module</p>
            <p className="mt-1 text-sm text-[#c5c5d2]">You have finished the roadmap. Revisit any module to revise.</p>
          </div>
          <Link href="/networking" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-6 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Back to the roadmap <span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </div>
  );
}
