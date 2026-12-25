"use client";

import React, { useState } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

interface FlowStep {
  step: string;
  slug: string;
  title: string;
  badge: string;
  color: string;
  summary: string;
  branches: { name: string; items: { headline: string; detail: string }[] }[];
  outcomes: string[];
  tools: string[];
}

const customRoadmap: FlowStep[] = [
  {
    step: "01",
    slug: "/networking/introduction",
    title: "Introduction to Networking",
    badge: "The Starting Point",
    color: "#34d399",
    summary: "How devices connect, talk, and share resources, from a Bluetooth link to the global Internet.",
    branches: [
      {
        name: "Network basics",
        items: [
          { headline: "What is a network?", detail: "Devices linked by cables or wireless signals to share files, internet access, and resources like printers and storage." },
          { headline: "Network vs networking", detail: "A network is the setup. Networking is the job of building, running, securing, and troubleshooting it." },
          { headline: "Internet, intranet, extranet", detail: "The Internet is public and worldwide. An intranet is private to one organisation. An extranet opens a limited slice to trusted partners." },
          { headline: "Client-server vs peer-to-peer", detail: "Servers answer many clients and centralise logins (domain). In peer-to-peer every PC is equal and keeps its own accounts (workgroup)." },
        ],
      },
      {
        name: "Types, devices, topologies",
        items: [
          { headline: "Seven network types", detail: "PAN (about 10 m), LAN (one building), CAN (campus), MAN (city), WAN (worldwide), SAN (storage), and VPN (encrypted tunnel over the Internet)." },
          { headline: "Core devices", detail: "A NIC connects a host. A hub repeats signals to every port. A switch forwards by MAC. A router forwards between networks by IP. A firewall filters traffic." },
          { headline: "Topologies", detail: "Point-to-point, bus, ring, star, extended star, and full mesh. Star is the modern LAN standard. Full mesh needs n(n−1)/2 links." },
        ],
      },
    ],
    outcomes: ["Name the seven network types and pick one for a scenario.", "Explain how a hub, switch, and router forward differently.", "Compare topologies and calculate full-mesh links."],
    tools: ["ip a", "ipconfig /all", "arp -a"],
  },
  {
    step: "02",
    slug: "/networking/osi-model",
    title: "The OSI 7-Layer Model and TCP/IP Model",
    badge: "Conceptual Blueprint",
    color: "#c084fc",
    summary: "Seven layers that explain what happens to data before it leaves your computer, and the four-layer model the Internet really runs on.",
    branches: [
      {
        name: "Upper layers (the data)",
        items: [
          { headline: "Layer 7 · Application", detail: "The protocols apps use, such as HTTP, DNS, SMTP, and SSH. It is the protocol behind the app, not the app's screen." },
          { headline: "Layer 6 · Presentation", detail: "Formats, compresses, and encrypts data (UTF-8, gzip, TLS) so both sides understand it." },
          { headline: "Layer 5 · Session", detail: "Creates, maintains, and ends the conversation, for example login sessions and cookies." },
        ],
      },
      {
        name: "Lower layers (the delivery)",
        items: [
          { headline: "Layer 4 · Transport (segments)", detail: "Delivers to the right program using ports. TCP is reliable and ordered. UDP is fast with no guarantees." },
          { headline: "Layer 3 · Network (packets)", detail: "Host-to-host delivery across networks using IP addresses and routers." },
          { headline: "Layer 2 · Data Link (frames)", detail: "Node-to-node delivery on one local network using MAC addresses, with an FCS to catch damaged frames." },
          { headline: "Layer 1 · Physical (bits)", detail: "Turns frames into electrical pulses, light, or radio signals." },
        ],
      },
      {
        name: "TCP/IP model",
        items: [
          { headline: "Four layers", detail: "Application (OSI 7, 6, 5), Transport (TCP and UDP), Internet (IP, ICMP, routing), and Network Access (OSI 2 and 1)." },
          { headline: "OSI vs TCP/IP", detail: "OSI is the detailed teaching model. TCP/IP is the model real protocols are built on. Use OSI to talk about problems and TCP/IP to understand protocols." },
          { headline: "TCP three-way handshake", detail: "SYN, then SYN + ACK, then ACK. It agrees on sequence numbers before data flows. Port scanners use it to tell open ports from closed ones." },
        ],
      },
      {
        name: "How data moves and how to fix it",
        items: [
          { headline: "Encapsulation", detail: "Going down, each layer adds its header: data, segment, packet, frame, bits. The receiver removes them in reverse as the data goes up." },
          { headline: "Opening a website", detail: "DNS finds the IP, TCP connects to port 443, TLS secures the link, and HTTP sends the request. Every router hop rewrites the frame's MAC addresses." },
          { headline: "Troubleshoot bottom-up", detail: "Start at Layer 1 and test one layer at a time. Move up only when the layer below works." },
        ],
      },
    ],
    outcomes: ["Name each layer, its data unit, and a typical device.", "Map any protocol to its layer in both models.", "Describe encapsulation and the three-way handshake step by step."],
    tools: ["ping", "traceroute host", "nc -zv host 443", "curl -v https://host"],
  },
  {
    step: "03",
    slug: "/networking/ip-addressing",
    title: "IP Addresses (IPv4 & IPv6)",
    badge: "Device Identification",
    color: "#fbbf24",
    summary: "How computers find each other: 32-bit IPv4, private ranges, special addresses, and 128-bit IPv6.",
    branches: [
      {
        name: "IPv4 essentials",
        items: [
          { headline: "IP vs MAC", detail: "A MAC is the hardware address burned into the NIC and works on the local network. An IP is logical, changes with the network, and works end to end." },
          { headline: "Dotted decimal", detail: "32 bits written as four octets (0 to 255), for example 192.168.1.10. Every address has a network part and a host part." },
          { headline: "Public vs private", detail: "Private ranges are 10.0.0.0/8, 172.16.0.0/12 (172.16 to 172.31), and 192.168.0.0/16. They are not routed on the Internet and need NAT to go out." },
          { headline: "Special addresses", detail: "127.0.0.1 is loopback (this machine). 169.254.x.x is APIPA, a fallback when DHCP fails. 0.0.0.0/0 means any address and is used for the default route." },
        ],
      },
      {
        name: "IPv6",
        items: [
          { headline: "Why IPv6?", detail: "IPv4 has about 4.3 billion addresses and they ran out. IPv6 uses 128 bits written in hex, for example 2001:db8::1." },
          { headline: "Address types", detail: "Global unicast (2000::/3, public), unique local (FC00::/7, private), link-local (FE80::/10, local only), multicast (FF00::/8), and loopback (::1)." },
          { headline: "No broadcast", detail: "IPv6 replaces broadcast with multicast, and uses NDP instead of ARP to find neighbours." },
        ],
      },
    ],
    outcomes: ["Tell public, private, loopback, and APIPA addresses apart.", "Explain why IPv6 exists and read a shortened address.", "Describe the difference between an IP and a MAC."],
    tools: ["ip a", "ipconfig", "ping 127.0.0.1", "ping -6 ::1"],
  },
  {
    step: "04",
    slug: "/networking/subnetting",
    title: "Subnetting & Supernetting Engine",
    badge: "Address Sizing",
    color: "#34d399",
    summary: "Carving a large block of IPs into right-sized networks to avoid waste and isolate traffic.",
    branches: [
      {
        name: "Subnet math",
        items: [
          { headline: "What is subnetting?", detail: "Splitting one network into smaller ones so teams and servers get their own boundaries and broadcast domains." },
          { headline: "CIDR notation", detail: "/26 means the first 26 bits are the network part. The mask is 255.255.255.192." },
          { headline: "The 8 outputs", detail: "Subnet mask, total subnets (2^N), usable hosts (2^H − 2), block size, network ID, first host, last host, and broadcast address." },
          { headline: "Worked example", detail: "192.168.1.0/26 has a block size of 64 and 62 usable hosts. Subnets start at .0, .64, .128, and .192. The first has hosts .1 to .62 and broadcast .63." },
        ],
      },
      {
        name: "FLSM, VLSM, and summarisation",
        items: [
          { headline: "FLSM (fixed length)", detail: "Equal slices. Easy to plan, but it wastes addresses when needs differ." },
          { headline: "VLSM (variable length)", detail: "Different mask sizes for different needs, such as /30 for a 2-router link and /26 for 60 PCs. Allocate the largest need first." },
          { headline: "Supernetting", detail: "Merge contiguous subnets into one summary route, for example 192.168.0.0/24 plus 192.168.1.0/24 becomes 192.168.0.0/23, so routing tables stay small." },
        ],
      },
    ],
    outcomes: ["Find the network ID, range, and broadcast of any subnet.", "Plan a VLSM scheme for a small company.", "Summarise contiguous subnets into one route."],
    tools: ["ipcalc 192.168.1.0/26", "ip route"],
  },
  {
    step: "05",
    slug: "/networking/discovery",
    title: "Host Discovery & Diagnostic Protocols",
    badge: "ARP & ICMP",
    color: "#fb7185",
    summary: "Finding who is online: turning IPs into MACs and testing reachability and delay.",
    branches: [
      {
        name: "Address Resolution Protocol",
        items: [
          { headline: "How ARP works", detail: "The PC broadcasts \"Who has 192.168.1.1?\". The owner replies with its MAC and the PC caches it in its ARP table. ARP works only inside one subnet. For other networks the PC resolves its gateway." },
          { headline: "Simple vs proxy ARP", detail: "Simple ARP answers for a device's own address. Proxy ARP lets a router answer on behalf of a host on another network." },
          { headline: "Gratuitous ARP", detail: "A device announces its own IP on startup or change to detect duplicate IPs and refresh caches. ARP has no authentication, which is why ARP spoofing works." },
        ],
      },
      {
        name: "ICMP and connectivity testing",
        items: [
          { headline: "Ping", detail: "Sends ICMP type 8 (echo request) and expects type 0 (echo reply). It shows reachability and round-trip time." },
          { headline: "TTL and traceroute", detail: "Each router lowers TTL by 1. At 0 the packet is dropped and the router returns ICMP type 11 (time exceeded). Traceroute uses this to list every hop." },
          { headline: "Other messages", detail: "Type 3 means destination unreachable. A reply's TTL hints at the OS: about 64 for Linux, 128 for Windows, 255 for Cisco." },
        ],
      },
    ],
    outcomes: ["Read an ARP table and explain each entry.", "Use ping and traceroute to find where a path breaks.", "Explain why ARP and ICMP matter for scanning and defence."],
    tools: ["arp -a", "ip neigh", "ping host", "traceroute host", "nmap -sn 192.168.1.0/24"],
  },
  {
    step: "06",
    slug: "/networking/routing-switching",
    title: "Routing & Switching (Targeted Core)",
    badge: "Practical Forwarding",
    color: "#22d3ee",
    summary: "Moving packets between subnets and keeping local networks fast and loop-free.",
    branches: [
      {
        name: "Essential routing",
        items: [
          { headline: "Route decision order", detail: "Longest prefix match first, then lowest administrative distance (AD), then lowest metric." },
          { headline: "Static and default routes", detail: "Static routes are typed in by hand. The default route 0.0.0.0/0 is the gateway of last resort, usually pointing to the ISP." },
          { headline: "Dynamic routing", detail: "RIP counts hops (maximum 15, and 16 means unreachable). OSPF is link-state and runs Dijkstra on link cost to find the shortest path." },
          { headline: "Reading a routing table", detail: "Each entry has a prefix, next hop, and exit interface. Directly connected networks appear automatically." },
        ],
      },
      {
        name: "Essential switching and VLANs",
        items: [
          { headline: "How a switch learns", detail: "It records each frame's source MAC and port in the CAM table, sends known destinations to one port, and floods unknown ones." },
          { headline: "VLANs", detail: "One physical switch becomes several virtual LANs, each its own broadcast domain. Hosts in different VLANs need a router or Layer 3 switch to talk (inter-VLAN routing)." },
          { headline: "Access vs trunk ports", detail: "Access ports carry one VLAN to a PC (untagged). Trunk ports link switches and carry many VLANs using 802.1Q tags." },
          { headline: "Spanning Tree (STP)", detail: "Blocks redundant links on purpose so frames cannot loop and cause a broadcast storm. A blocked link takes over if the active one fails." },
        ],
      },
    ],
    outcomes: ["Predict which route a router picks for a packet.", "Configure a default route and a VLAN in a lab.", "Explain how STP prevents a broadcast storm."],
    tools: ["ip route", "show ip route", "show mac address-table", "show vlan brief"],
  },
  {
    step: "07",
    slug: "/networking/services",
    title: "Network Services (DHCP & DNS)",
    badge: "Automated Services",
    color: "#fbbf24",
    summary: "The services that hand out addresses automatically and turn names into IPs.",
    branches: [
      {
        name: "DHCP",
        items: [
          { headline: "What DHCP hands out", detail: "IP address, subnet mask, default gateway, and DNS server, for a limited lease time. It uses UDP ports 67 (server) and 68 (client)." },
          { headline: "The DORA process", detail: "Discover (client broadcasts), Offer (server proposes an IP), Request (client accepts), Acknowledge (lease confirmed)." },
          { headline: "DHCP relay", detail: "Routers do not forward broadcasts. An ip helper-address on the router passes client requests to a remote DHCP server." },
        ],
      },
      {
        name: "Domain Name System",
        items: [
          { headline: "Name to IP", detail: "Turns names like google.com into IP addresses. It uses UDP port 53, and TCP for large replies and zone transfers." },
          { headline: "Hierarchy", detail: "The resolver asks a root server, then the TLD server (.com), then the authoritative server that holds the real record. Answers are cached for the record's TTL." },
          { headline: "Common records", detail: "A (IPv4), AAAA (IPv6), CNAME (alias), MX (mail), NS (name server), PTR (reverse lookup), and TXT (text, such as SPF)." },
        ],
      },
    ],
    outcomes: ["Walk through DORA and name the four packets.", "Explain how a DNS lookup travels from resolver to authoritative server.", "Read the common record types in a query result."],
    tools: ["ipconfig /renew", "nslookup google.com", "dig google.com A", "dig -x 8.8.8.8"],
  },
  {
    step: "08",
    slug: "/networking/remote-access",
    title: "Remote Access & Security Protocol",
    badge: "Terminal Access",
    color: "#c084fc",
    summary: "Controlling routers, switches, and servers from a terminal: why cleartext is dangerous and how SSH fixes it.",
    branches: [
      {
        name: "Telnet (legacy, cleartext)",
        items: [
          { headline: "How it works", detail: "Gives a remote terminal over TCP port 23, often found on old switches and routers." },
          { headline: "Why it is insecure", detail: "Passwords and commands cross the wire in cleartext, so anyone on the path can read them with a sniffer such as Wireshark. Use it only in a closed lab." },
        ],
      },
      {
        name: "SSH (the secure standard)",
        items: [
          { headline: "How it protects you", detail: "Runs on TCP port 22. Public-key cryptography (such as RSA) sets up the session and proves the server's identity. A fast symmetric key then encrypts the traffic." },
          { headline: "Setup on a Cisco device", detail: "Set a hostname and domain name, generate RSA keys, create a local user, then restrict the VTY lines to SSH only." },
          { headline: "Keys vs passwords", detail: "Key-based login is stronger than passwords. Check the host key fingerprint on first connect to avoid a man-in-the-middle." },
        ],
      },
    ],
    outcomes: ["Explain why Telnet is unsafe using a packet capture.", "Enable SSH-only access on a lab router or switch.", "Log in with SSH keys instead of passwords."],
    tools: ["ssh user@host", "ssh-keygen -t ed25519", "crypto key generate rsa", "transport input ssh"],
  },
];

const studyLoop = [
  { n: "1", title: "Read the notes", text: "Open the module and read it through once. Use the interactive diagrams, not just the text." },
  { n: "2", title: "Try the commands", text: "Run the listed commands on your own PC or in a lab. Seeing real output makes the idea stick." },
  { n: "3", title: "Take the quiz", text: "Finish with the module quiz. Come back to any topic you missed before moving on." },
];

/* ------------------------------------------------------------------ */
/* SMALL COMPONENTS                                                    */
/* ------------------------------------------------------------------ */

function Cmd({ children }: { children: React.ReactNode }) {
  return <code className="inline-block rounded-md border border-[#3e3f4b] bg-[#121113] px-2 py-1 font-mono text-xs text-[#10a37f]">{children}</code>;
}

/* ------------------------------------------------------------------ */
/* PAGE                                                                */
/* ------------------------------------------------------------------ */

export default function CurriculumFlowPage() {
  const [expandedStep, setExpandedStep] = useState<string | null>(null);

  const toggleStep = (e: React.MouseEvent, step: string) => {
    e.preventDefault();
    e.stopPropagation();
    setExpandedStep((prev) => (prev === step ? null : step));
  };

  return (
    <div className="text-[#ececf1] selection:bg-[#10a37f]/30">
      <div className="mx-auto max-w-5xl pb-16">
        {/* ================= HERO ================= */}
        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Curriculum</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">{customRoadmap.length} module roadmap</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">Networking Learning Flow</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              A step-by-step plan of everything we will cover. Build the concepts first, then move on to labs and packet inspection.
            </p>
            <p className="mt-4 text-sm text-[#8e8ea0]">
              Click a card to open its notes, or click the <span className="font-semibold text-[#10a37f]">arrow button</span> to preview its topics.
            </p>
            <div className="mt-8">
              <Link href={customRoadmap[0].slug} className="inline-flex rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">
                Start with Module 01 <span aria-hidden="true" className="ml-2">→</span>
              </Link>
            </div>
          </div>
        </header>

        {/* ================= TIMELINE ================= */}
        <div className="mt-10 space-y-8">
          {customRoadmap.map((node, index) => {
            const isExpanded = expandedStep === node.step;
            const isLast = index === customRoadmap.length - 1;

            return (
              <div key={node.step} className="flex items-start gap-4 md:gap-6">
                {/* Timeline line and number badge */}
                <div className="relative flex w-9 flex-shrink-0 flex-col items-center self-stretch md:w-10">
                  <div
                    className="z-10 flex h-9 w-9 items-center justify-center rounded-xl border-2 text-xs font-black transition-all md:h-10 md:w-10 md:text-sm"
                    style={{
                      borderColor: isExpanded ? node.color : "#3e3f4b",
                      backgroundColor: isExpanded ? `${node.color}26` : "#202123",
                      color: isExpanded ? node.color : "#a1a1aa",
                    }}
                  >
                    {node.step}
                  </div>
                  {!isLast && <div className="my-2 w-[2px] flex-1 rounded-full bg-[#2d2d30]" />}
                </div>

                {/* Main step card */}
                <Link
                  href={node.slug}
                  className="group/card block min-w-0 flex-1 space-y-4 rounded-2xl border-2 bg-[#202123] p-5 transition-colors duration-200 hover:bg-[#232428] md:p-7"
                  style={{ borderColor: isExpanded ? node.color : "#2d2d30" }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#8e8ea0]">Module {node.step}</span>
                        <span
                          className="rounded-md border px-2 py-0.5 text-xs font-bold"
                          style={{ color: node.color, backgroundColor: `${node.color}1a`, borderColor: `${node.color}40` }}
                        >
                          {node.badge}
                        </span>
                      </div>
                      <h2 className="text-xl font-bold tracking-tight text-[#ececf1] transition-colors group-hover/card:text-white md:text-2xl">{node.title}</h2>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => toggleStep(e, node.step)}
                      aria-expanded={isExpanded}
                      title={isExpanded ? "Collapse sub-topics" : "Expand sub-topics"}
                      aria-label={`Toggle module ${node.step} details`}
                      className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
                        isExpanded ? "border-[#10a37f] bg-[#10a37f]/20 text-[#10a37f]" : "border-[#3f3f46] bg-[#18181b] text-[#a1a1aa] hover:border-[#10a37f] hover:text-[#10a37f]"
                      }`}
                    >
                      <svg className={`h-4 w-4 transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                      </svg>
                    </button>
                  </div>

                  <p className="text-sm leading-7 text-[#a1a1aa] md:text-base">{node.summary}</p>

                  {isExpanded && (
                    <div
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      className="cursor-default space-y-4 border-t border-[#2d2d30] pt-5"
                    >
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {node.branches.map((branch) => (
                          <div key={branch.name} className="space-y-4 rounded-xl bg-[#121113] p-5">
                            <h3 className="flex items-center gap-2 text-sm font-bold" style={{ color: node.color }}>
                              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: node.color }} />
                              <span>{branch.name}</span>
                            </h3>
                            <div className="space-y-3.5">
                              {branch.items.map((item) => (
                                <div key={item.headline} className="space-y-1">
                                  <div className="flex items-center gap-2 text-sm font-semibold text-[#ececf1] md:text-base">
                                    <span className="text-xs" style={{ color: node.color }} aria-hidden="true">▸</span>
                                    <span>{item.headline}</span>
                                  </div>
                                  <p className="pl-4 text-xs leading-6 text-[#a1a1aa] md:text-sm">{item.detail}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-xl bg-[#121113] p-5">
                          <h3 className="text-sm font-bold text-[#10a37f]">You will be able to</h3>
                          <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                            {node.outcomes.map((o) => (
                              <li key={o} className="flex gap-2">
                                <span className="text-[#10a37f]" aria-hidden="true">✓</span>
                                <span>{o}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-xl bg-[#121113] p-5">
                          <h3 className="text-sm font-bold text-cyan-300">Commands and tools you will use</h3>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {node.tools.map((t) => <Cmd key={t}>{t}</Cmd>)}
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <span className="inline-flex items-center gap-2 rounded-lg border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1.5 text-xs font-semibold text-[#10a37f]">
                          Click the card anywhere to open the full notes <span aria-hidden="true">→</span>
                        </span>
                      </div>
                    </div>
                  )}
                </Link>
              </div>
            );
          })}
        </div>

        {/* ================= HOW TO STUDY ================= */}
        <section className="mt-14">
          <div className="mb-6 max-w-3xl">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[#10a37f]" />
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#10a37f]">How to approach it</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">A simple loop for every module</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {studyLoop.map((s) => (
              <div key={s.n} className="rounded-2xl border-2 border-[#2d2d30] bg-[#202123] p-5 md:p-6">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#10a37f] text-xs font-black text-zinc-950">{s.n}</span>
                <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#a1a1aa]">{s.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-2xl border-2 border-[#10a37f]/30 bg-[#10a37f]/5 p-5 md:p-6">
            <h3 className="font-bold text-[#10a37f]">Syllabus notes</h3>
            <ul className="mt-3 space-y-2.5 text-sm leading-7 text-[#c5c5d2]">
              <li className="flex gap-2">
                <span className="text-[#10a37f]" aria-hidden="true">▸</span>
                <span>
                  Follow the modules in order: <span className="font-semibold text-[#ececf1]">Basics → OSI and TCP/IP → IP addressing → Subnetting → Host discovery → Routing and switching → Services → Remote access</span>.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#10a37f]" aria-hidden="true">▸</span>
                <span>Routing and switching stay focused on the core: route selection, default routes, VLANs, and loop prevention.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-[#10a37f]" aria-hidden="true">▸</span>
                <span>Only test networks you own or have written permission to test. Practise in a home lab or a simulator.</span>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
