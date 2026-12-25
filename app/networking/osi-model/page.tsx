"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

type Block = { title: string; items: string[] };

type Layer = {
  number: number;
  name: string;
  color: string;
  short: string;
  pdu: string;
  pduNote: string;
  job: string[];
  analogy: string;
  steps: string[];
  deep: Block[];
  examples: string[];
  device: string;
  troubleshoot: string;
  pentest: string;
  attack: string;
  revise: string;
};

const layers: Layer[] = [
  {
    number: 7,
    name: "Application",
    color: "#34d399",
    short: "What the app says to the network",
    pdu: "Data",
    pduNote: "Data. This is the message made by the app, for example an HTTP request.",
    job: [
      "Works with networking applications.",
      "Gives the user an interface to reach network resources.",
      "Offers services and protocols like HTTPS, DNS, TFTP, Telnet, SSH, SMTP.",
      "It is NOT the app's screen. It is the protocol behind it.",
    ],
    analogy: "You order food at a restaurant. The menu and the way you place the order is the application protocol.",
    steps: [
      "You type example.com in your browser.",
      "The browser builds an HTTP request.",
      "The server replies with an HTML page.",
    ],
    deep: [
      { title: "Remember", items: ["PDU = Data.", "Port numbers (Layer 4) tell us which Layer 7 service is being used."] },
    ],
    examples: ["HTTP / HTTPS", "DNS", "SMTP / IMAP / POP3", "SSH", "Telnet", "FTP / TFTP", "SNMP"],
    device: "Servers, browsers, mail clients, APIs",
    troubleshoot: "Site shows 404 or 500? Login fails? DNS name not found? Check status codes, app logs, and test with curl.",
    attack: "SQL injection, XSS, broken access control, weak logins",
    pentest: "Most web bugs live here. Read requests and responses, test inputs, and check who is allowed to do what.",
    revise: "Layer 7 = the app's own language.",
  },
  {
    number: 6,
    name: "Presentation",
    color: "#22d3ee",
    short: "How data looks and is protected",
    pdu: "Data",
    pduNote: "Data. Still the same message, now formatted, compressed or encrypted.",
    job: [
      "Presents data in the format the receiver needs.",
      "Makes sure the data format stays unchanged.",
      "Handles encryption and decryption.",
      "Handles compression and decompression.",
    ],
    analogy: "Two people agree to write in English, in a PDF. Without that agreement, the message is unreadable.",
    steps: [
      "Browser and server agree on a character set (UTF-8).",
      "They agree on compression (gzip).",
      "TLS encrypts the data so others cannot read it.",
    ],
    deep: [
      { title: "Exam note", items: ["Many class notes place file formats like .doc, .txt, .pdf at this layer.", "In real networks, libraries and protocols (like TLS) do this job. There is no separate “Layer 6 software”."] },
      { title: "Remember", items: ["PDU = Data (some books call it “formatted data”)."] },
    ],
    examples: ["UTF-8 / ASCII", "JSON / XML", "gzip (compression)", "TLS (encryption)", "Base64", "doc / txt / pdf formats"],
    device: "Libraries and software, not boxes",
    troubleshoot: "Weird characters on screen? Certificate warning? Data will not parse? Think encoding and TLS.",
    attack: "Weak ciphers, bad certificates, encoding tricks, unsafe parsers",
    pentest: "Check the TLS version and certificate. Watch for encoding tricks that slip past input filters.",
    revise: "Layer 6 = format, compress, encrypt.",
  },
  {
    number: 5,
    name: "Session",
    color: "#c084fc",
    short: "Start, keep, and end a conversation",
    pdu: "Data",
    pduNote: "Data. Still the same message. Session information is managed around it.",
    job: [
      "Creates the session.",
      "Maintains the session while it runs.",
      "Terminates the session when finished.",
    ],
    analogy: "A phone call. You dial, you talk, you hang up. The session is the whole call.",
    steps: [
      "You log in to a website.",
      "The server gives you a session token (a cookie).",
      "Each request sends the token. Logout ends the session.",
    ],
    deep: [
      { title: "Remember", items: ["PDU = Data.", "Create → Maintain → Terminate."] },
    ],
    examples: ["Login sessions", "Cookies / tokens", "RPC calls", "Session timeouts"],
    device: "Apps and frameworks",
    troubleshoot: "Logged out too soon? Cannot stay logged in? Check cookie settings, token expiry, and server session storage.",
    attack: "Session hijacking, session fixation, replay attacks",
    pentest: "Can a token be stolen or reused? Does logout really kill the session? Is the token tied to one user?",
    revise: "Layer 5 = the conversation itself.",
  },
  {
    number: 4,
    name: "Transport",
    color: "#f0abfc",
    short: "Delivery to the right program",
    pdu: "Segment / Datagram",
    pduNote: "Segment (TCP) or Datagram (UDP). Data + a Layer 4 header that holds the port numbers.",
    job: [
      "Does end-to-end data delivery.",
      "Uses port numbers (port addresses).",
      "TCP = reliable. UDP = fast, no guarantees.",
    ],
    analogy: "A building address gets the parcel to the building. The apartment number (port) gets it to the right person.",
    steps: [
      "Your browser opens a TCP connection to port 443.",
      "TCP splits the data into segments.",
      "The server puts the segments back in order.",
    ],
    deep: [
      {
        title: "5 jobs of the Transport layer",
        items: [
          "1. Service point addressing: ports deliver data from one process to another process.",
          "2. Segmentation and reassembly: big data is cut into small segments, then rebuilt.",
          "3. Connection control: connection-oriented (TCP) or connectionless (UDP).",
          "4. Flow control: sender and receiver agree on the speed so the receiver is not flooded. Buffers (transmit and receive) are used.",
          "5. Error control: if data is lost, no ACK comes back, so the sender retransmits.",
        ],
      },
      {
        title: "Key words",
        items: [
          "Port number: identifies the Layer 7 service at Layer 4.",
          "Socket = IP address + port number.",
          "Multiplexing: many services share one Layer 4 (many → one).",
          "Demultiplexing: data is handed to the right service (one → many).",
          "Protocol number (in the IP header): TCP = 6, UDP = 17.",
        ],
      },
    ],
    examples: ["TCP", "UDP", "Ports", "Sockets", "Three-way handshake", "Flow control"],
    device: "Firewalls (port filtering), load balancers",
    troubleshoot: "Ping works but the app does not? Check the port is open, the service is listening, and the firewall allows it.",
    attack: "Port scans, SYN floods, open ports left exposed",
    pentest: "Port scanning lives here. Open port = something is listening. Find out WHAT.",
    revise: "Layer 4 = ports + TCP/UDP.",
  },
  {
    number: 3,
    name: "Network",
    color: "#fbbf24",
    short: "IP addresses and routing",
    pdu: "Packet",
    pduNote: "Packet. The segment + an IP header that holds the source and destination IP.",
    job: [
      "Does source-to-destination (host-to-host) delivery.",
      "Gives every device a logical address (IP).",
      "Picks the best path to the destination (routing).",
    ],
    analogy: "The postal system. City and street names help mail travel across the country.",
    steps: [
      "Your PC puts the server's IP address on the packet.",
      "It sends the packet to your router (default gateway).",
      "Routers pass it along, hop by hop, until it arrives.",
    ],
    deep: [
      {
        title: "IPv4 header fields",
        items: [
          "Version (4 bit): IPv4 = 0100, IPv6 = 0110.",
          "Header length (4 bit): 20 bytes minimum, 60 bytes maximum.",
          "TTL: life of the packet. Stops loops.",
          "Protocol (8 bit): what is inside (TCP, UDP...).",
          "Checksum (16 bit): error check of the header.",
          "Source IP (32 bit): who sent it.",
          "Destination IP (32 bit): who should get it.",
        ],
      },
      {
        title: "TTL rules",
        items: [
          "Goes down by 1 at every hop.",
          "If TTL hits 0 before the destination, the packet is dropped.",
          "If it hits 0 at the destination, the packet is still received.",
          "Common starting values: Linux/Unix 64, Windows 128, Cisco 255.",
        ],
      },
      {
        title: "Fragmentation and MTU",
        items: [
          "Fragmentation = cutting a packet into smaller pieces at Layer 3.",
          "IP MTU = biggest packet the interface will send. Usually 1500 bytes, and you can change it.",
          "Ethernet itself carries up to 1500 bytes of payload. It is fixed by the standard.",
        ],
      },
    ],
    examples: ["IPv4 / IPv6", "ICMP (ping)", "Routing", "Subnets", "TTL"],
    device: "Routers, Layer 3 switches",
    troubleshoot: "Cannot reach another network? Check IP, subnet mask, gateway, and routes. Use ping and traceroute.",
    attack: "IP spoofing, ICMP recon, bad routing, weak segmentation",
    pentest: "Find live hosts and map the network. Check if firewalls really separate the subnets. TTL in a ping reply can hint at the OS.",
    revise: "Layer 3 = IP + routers.",
  },
  {
    number: 2,
    name: "Data Link",
    color: "#fb7185",
    short: "Delivery on the local network",
    pdu: "Frame",
    pduNote: "Frame. The packet + an Ethernet header (MAC addresses) and an FCS at the end.",
    job: [
      "Does node-to-node delivery of data.",
      "Uses MAC (physical) addresses.",
      "Wraps data into frames.",
    ],
    analogy: "Inside one office building, you deliver to a desk number. You do not need the whole city address.",
    steps: [
      "Your PC wants to reach the router.",
      "It asks “who has this IP?” (ARP).",
      "It sends a frame to the router's MAC address.",
    ],
    deep: [
      {
        title: "5 jobs of the Data Link layer",
        items: [
          "1. Framing: wraps the packet with an Ethernet header.",
          "2. Addressing: adds MAC addresses to move the frame node to node.",
          "3. Error control: FCS / CRC finds damaged frames.",
          "4. Flow control: matches sending speed to receiving speed.",
          "5. Access control: on a shared channel, send only when it is idle.",
        ],
      },
      {
        title: "Ethernet frame fields",
        items: [
          "Preamble (7 bytes): alerts the next node that data is coming.",
          "Destination MAC (6 bytes): who receives the frame.",
          "Source MAC (6 bytes): who sent the frame.",
          "Type (2 bytes): what is inside. IPv4 = 0x0800, IPv6 = 0x86DD, ARP = 0x0806.",
          "FCS at the end: the error check.",
        ],
      },
    ],
    examples: ["Ethernet", "Wi-Fi (802.11)", "MAC address", "Switches", "VLAN", "ARP", "FCS / CRC"],
    device: "Switches, wireless access points, NICs",
    troubleshoot: "Cannot even reach the gateway? Check VLAN, switch port, Wi-Fi connection, and the ARP table.",
    attack: "ARP spoofing, MAC spoofing, rogue access points, VLAN hopping",
    pentest: "Being on the local network gives extra power. Test for ARP spoofing and weak VLAN setup.",
    revise: "Layer 2 = MAC + switches.",
  },
  {
    number: 1,
    name: "Physical",
    color: "#94a3b8",
    short: "Cables, signals, and radio",
    pdu: "Bits",
    pduNote: "Bits. The frame turned into 1s and 0s and sent as signals.",
    job: [
      "Turns the frame into electrical signals or electromagnetic waves.",
      "Moves traffic over wires (wired) or air (wireless).",
      "Covers cables, ports, and connectors.",
    ],
    analogy: "The road and the truck. Nothing moves without them.",
    steps: [
      "Your PC turns bits into electrical pulses.",
      "The pulses travel down the cable.",
      "The next device reads them back into bits.",
    ],
    deep: [
      { title: "Devices at this layer", items: ["Hub", "Repeater", "Modem", "Connectors and cables"] },
      { title: "Remember", items: ["These devices have no “brain”. They do not read addresses. They only pass signals along.", "PDU = Bits."] },
    ],
    examples: ["Copper cable", "Fiber", "Radio (Wi-Fi)", "Hubs", "Repeaters", "Connectors"],
    device: "Cables, hubs, repeaters, modems",
    troubleshoot: "No link light? Loose or broken cable? Wi-Fi off? Always check this first. It is the cheapest fix.",
    attack: "Plugging in a rogue device, cable tapping, jamming, theft",
    pentest: "Physical access can beat every software defence. Check locks, open wall ports, and unattended devices.",
    revise: "Layer 1 = cables and signals.",
  },
];

const ports = [
  { service: "FTP", port: "20 / 21", transport: "TCP", notes: "File transfer. 20 = data, 21 = control. Sends passwords in clear text." },
  { service: "SSH", port: "22", transport: "TCP", notes: "Secure remote login. Also used for SFTP." },
  { service: "Telnet", port: "23", transport: "TCP", notes: "Old remote login. No encryption. Avoid it." },
  { service: "SMTP", port: "25", transport: "TCP", notes: "Sends email between servers." },
  { service: "DNS", port: "53", transport: "UDP and TCP", notes: "Turns names into IPs. TCP is used for big replies and zone transfers." },
  { service: "DHCP", port: "67 / 68", transport: "UDP", notes: "Gives out IP addresses. 67 = server, 68 = client." },
  { service: "TFTP", port: "69", transport: "UDP", notes: "Very simple file transfer. No login." },
  { service: "HTTP", port: "80", transport: "TCP", notes: "Normal web traffic, not encrypted." },
  { service: "POP3", port: "110", transport: "TCP", notes: "Downloads email to your device." },
  { service: "NTP", port: "123", transport: "UDP", notes: "Keeps clocks in sync." },
  { service: "IMAP", port: "143", transport: "TCP", notes: "Reads email on the server." },
  { service: "SNMP", port: "161 / 162", transport: "UDP", notes: "161 = queries to the device. 162 = alerts (traps) sent to the manager." },
  { service: "BGP", port: "179", transport: "TCP", notes: "Routing between big networks (ISPs)." },
  { service: "LDAP", port: "389", transport: "TCP and UDP", notes: "Directory lookups. Secure version uses 636." },
  { service: "HTTPS", port: "443", transport: "TCP", notes: "Web over TLS. HTTP/3 uses QUIC over UDP 443." },
  { service: "SMB", port: "445", transport: "TCP", notes: "Windows file sharing. Never expose it to the internet." },
  { service: "RIP", port: "520", transport: "UDP", notes: "Simple routing updates." },
  { service: "MySQL", port: "3306", transport: "TCP", notes: "Database. Should not be open to the world." },
  { service: "RDP", port: "3389", transport: "TCP and UDP", notes: "Windows remote desktop. Common attack target." },
];

const sections = [
  { id: "overview", label: "Overview" },
  { id: "layers", label: "7 Layers" },
  { id: "encapsulation", label: "Encapsulation" },
  { id: "transport", label: "TCP vs UDP" },
  { id: "ports", label: "Ports" },
  { id: "tcpip", label: "TCP/IP" },
  { id: "troubleshooting", label: "Troubleshooting" },
  { id: "pentest", label: "Pentesting" },
  { id: "revise", label: "Revision" },
];

const quiz = [
  {
    q: "A website's port 443 responds, but the browser shows a certificate warning. Where do you look next?",
    options: ["Physical cable", "TLS / certificate", "MAC addresses"],
    answer: 1,
    why: "The connection works, so Layers 1–4 are fine. The problem is the certificate (TLS).",
  },
  {
    q: "Your PC cannot even ping the default gateway. Which layers do you check first?",
    options: ["Layer 7 and 6", "Layer 1 and 2", "Layer 5"],
    answer: 1,
    why: "If you cannot reach the local router, check cable, Wi-Fi, switch port, and VLAN first.",
  },
  {
    q: "A ping reply comes back with TTL 127. What is a good guess?",
    options: ["A Windows host, one hop away", "A Linux host", "A Cisco router"],
    answer: 0,
    why: "Windows starts at 128. One router hop lowers it to 127.",
  },
  {
    q: "A scan shows port 3306 is open. What does that prove?",
    options: ["The database is hacked", "Something is listening there", "The password is weak"],
    answer: 1,
    why: "Open only means reachable. You must still find out what runs there and whether it is vulnerable.",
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

function OsiStack({ activeLayer, onSelect }: { activeLayer: number; onSelect: (n: number) => void }) {
  return (
    <svg viewBox="0 0 380 470" role="group" aria-label="Interactive seven-layer OSI model" className="h-auto w-full">
      <defs>
        <linearGradient id="stackGlow" x1="0" x2="1">
          <stop offset="0%" stopColor="#10a37f" stopOpacity=".14" />
          <stop offset="100%" stopColor="#06b6d4" stopOpacity=".05" />
        </linearGradient>
      </defs>
      <text x="40" y="20" fill="#8e8ea0" fontSize="10" letterSpacing="2" fontWeight="700">TAP A LAYER</text>
      <text x="362" y="20" fill="#8e8ea0" fontSize="9" textAnchor="end">DATA UNIT</text>
      <path d="M16 44 V416" stroke="#3e3f4b" strokeWidth="2" strokeDasharray="4 7" />
      <path d="M16 44 l-5 8 m5 -8 l5 8 M16 416 l-5 -8 m5 8 l5 -8" stroke="#10a37f" strokeWidth="2" fill="none" />
      <text x="2" y="436" fill="#8e8ea0" fontSize="9">Send ↓ 7→1</text>
      <text x="2" y="450" fill="#8e8ea0" fontSize="9">Receive ↑ 1→7</text>
      {layers.map((layer, index) => {
        const y = 36 + index * 55;
        const selected = activeLayer === layer.number;
        return (
          <g
            key={layer.number}
            onClick={() => onSelect(layer.number)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(layer.number);
              }
            }}
            tabIndex={0}
            role="button"
            aria-pressed={selected}
            aria-label={`Layer ${layer.number}: ${layer.name}`}
            className="cursor-pointer outline-none"
          >
            <rect x="36" y={y} width="334" height="46" rx="11" fill={selected ? layer.color : "url(#stackGlow)"} fillOpacity={selected ? ".2" : "1"} stroke={selected ? layer.color : "#3e3f4b"} strokeWidth={selected ? "2.5" : "1"} />
            <rect x="45" y={y + 8} width="30" height="30" rx="8" fill={layer.color} fillOpacity=".18" stroke={layer.color} strokeOpacity=".8" />
            <text x="60" y={y + 28} fill={layer.color} textAnchor="middle" fontSize="13" fontWeight="800">{layer.number}</text>
            <text x="85" y={y + 20} fill="#ececf1" fontSize="13.5" fontWeight="700">{layer.name}</text>
            <text x="85" y={y + 35} fill="#a1a1aa" fontSize="10">{layer.short}</text>
            <text x="360" y={y + 20} fill={layer.color} textAnchor="end" fontSize="9" fontWeight="700">{layer.pdu.split(" ")[0].toUpperCase()}</text>
          </g>
        );
      })}
    </svg>
  );
}

function EncapsulationDiagram() {
  const rows = [
    { y: 14, title: "Layers 7–5 · Application", note: "Your message", color: "#34d399", pieces: [{ w: 200, label: "DATA", data: true }] },
    { y: 96, title: "Layer 4 · Transport", note: "Adds port numbers (segment)", color: "#c084fc", pieces: [{ w: 70, label: "TCP header" }, { w: 200, label: "DATA", data: true }] },
    { y: 178, title: "Layer 3 · Network", note: "Adds IP addresses (packet)", color: "#fbbf24", pieces: [{ w: 70, label: "IP header" }, { w: 70, label: "TCP header" }, { w: 200, label: "DATA", data: true }] },
    { y: 260, title: "Layer 2 · Data Link", note: "Adds MAC addresses + FCS (frame)", color: "#fb7185", pieces: [{ w: 70, label: "MAC header" }, { w: 70, label: "IP header" }, { w: 70, label: "TCP header" }, { w: 200, label: "DATA", data: true }, { w: 60, label: "FCS" }] },
  ];
  return (
    <svg viewBox="0 0 560 360" role="img" aria-label="Headers are added to the data at each layer as it moves down" className="h-auto w-full">
      {rows.map((row, i) => {
        let offset = 0;
        return (
          <g key={row.title}>
            <text x="20" y={row.y + 14} fill={row.color} fontSize="12" fontWeight="800">{row.title}</text>
            <text x="540" y={row.y + 14} fill="#a1a1aa" fontSize="10.5" textAnchor="end">{row.note}</text>
            {row.pieces.map((p, j) => {
              const x = 20 + offset;
              offset += p.w;
              return (
                <g key={j}>
                  <rect x={x} y={row.y + 24} width={p.w} height="38" rx="5" fill={p.data ? "#121113" : row.color + "22"} stroke={p.data ? "#52525b" : row.color} />
                  <text x={x + p.w / 2} y={row.y + 48} fill="#ececf1" fontSize="10" fontWeight="700" textAnchor="middle">{p.label}</text>
                </g>
              );
            })}
            {i < rows.length - 1 && <path d={`M280 ${row.y + 66} V${row.y + 80}`} stroke="#52525b" strokeWidth="1.5" strokeDasharray="3 3" />}
          </g>
        );
      })}
      <text x="20" y="352" fill="#34d399" fontSize="11" fontWeight="700">Layer 1 turns the whole frame into bits and sends it.</text>
    </svg>
  );
}

function HandshakeDiagram() {
  const rows = [
    { y: 70, label: "SYN", sub: "SYN=1  Seq=100  Ack=0", dir: 1 },
    { y: 140, label: "SYN + ACK", sub: "Seq=200  Ack=101", dir: -1 },
    { y: 210, label: "ACK", sub: "Seq=101  Ack=201", dir: 1 },
  ];
  return (
    <svg viewBox="0 0 360 290" role="img" aria-label="TCP three-way handshake with sequence numbers" className="h-auto w-full">
      <defs>
        <marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#c084fc" /></marker>
      </defs>
      <text x="50" y="24" fill="#ececf1" fontSize="13" fontWeight="700" textAnchor="middle">PC</text>
      <text x="310" y="24" fill="#ececf1" fontSize="13" fontWeight="700" textAnchor="middle">Server</text>
      <path d="M50 38 V280" stroke="#3e3f4b" strokeWidth="2" />
      <path d="M310 38 V280" stroke="#3e3f4b" strokeWidth="2" />
      {rows.map((r) => (
        <g key={r.label}>
          <path d={r.dir === 1 ? `M52 ${r.y} L306 ${r.y + 24}` : `M308 ${r.y} L54 ${r.y + 24}`} stroke="#c084fc" strokeWidth="2" markerEnd="url(#arr)" />
          <text x="180" y={r.y - 8} fill="#c084fc" fontSize="12" fontWeight="800" textAnchor="middle">{r.label}</text>
          <text x="180" y={r.y + 42} fill="#a1a1aa" fontSize="10.5" textAnchor="middle">{r.sub}</text>
        </g>
      ))}
    </svg>
  );
}

function TcpIpMap() {
  const osi = layers;
  const boxH = 40;
  const gap = 6;
  const rowY = (i: number) => 10 + i * (boxH + gap);
  const right = [
    { label: "Application", from: 0, to: 2, color: "#34d399" },
    { label: "Transport", from: 3, to: 3, color: "#f0abfc" },
    { label: "Internet", from: 4, to: 4, color: "#fbbf24" },
    { label: "Network Access", from: 5, to: 6, color: "#fb7185" },
  ];
  return (
    <svg viewBox="0 0 520 330" role="img" aria-label="OSI layers mapped to the four TCP/IP layers" className="h-auto w-full">
      <text x="20" y="8" fill="#8e8ea0" fontSize="0">.</text>
      {osi.map((l, i) => (
        <g key={l.number}>
          <rect x="10" y={rowY(i)} width="210" height={boxH} rx="9" fill={l.color + "22"} stroke={l.color} />
          <text x="26" y={rowY(i) + 25} fill="#ececf1" fontSize="12.5" fontWeight="700">{l.number} · {l.name}</text>
        </g>
      ))}
      {right.map((r) => {
        const y1 = rowY(r.from);
        const y2 = rowY(r.to) + boxH;
        return (
          <g key={r.label}>
            <path d={`M222 ${y1 + 4} Q245 ${(y1 + y2) / 2} 268 ${y1 + 4} M222 ${y2 - 4} Q245 ${(y1 + y2) / 2} 268 ${y2 - 4}`} stroke={r.color} strokeWidth="1.2" fill="none" strokeOpacity=".7" />
            <rect x="272" y={y1} width="238" height={y2 - y1} rx="9" fill={r.color + "22"} stroke={r.color} strokeWidth="1.5" />
            <text x="391" y={(y1 + y2) / 2 + 5} fill="#ececf1" fontSize="13.5" fontWeight="800" textAnchor="middle">{r.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function BlockList({ block, color }: { block: Block; color: string }) {
  return (
    <div className="rounded-xl bg-[#121113] p-4">
      <h4 className="text-sm font-bold" style={{ color }}>{block.title}</h4>
      <ul className="mt-2 space-y-1.5 text-sm leading-6 text-[#c5c5d2]">
        {block.items.map((it) => <li key={it} className="flex gap-2"><span aria-hidden="true" style={{ color }}>▸</span><span>{it}</span></li>)}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* PAGE                                                                */
/* ------------------------------------------------------------------ */

// Set to false to make the topic nav scroll away with the page instead of sticking.
const STICKY_NAV = true;

export default function OsiModelPage() {
  const [activeSection, setActiveSection] = useState("overview");
  const [activeLayer, setActiveLayer] = useState(7);
  const navRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [transportFilter, setTransportFilter] = useState("All");
  const [showAllPorts, setShowAllPorts] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const layer = layers.find((l) => l.number === activeLayer) ?? layers[0];

  const filteredPorts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ports.filter((p) => {
      const matchesSearch = !q || `${p.service} ${p.port} ${p.transport} ${p.notes}`.toLowerCase().includes(q);
      const matchesTransport = transportFilter === "All" || p.transport.toLowerCase().includes(transportFilter.toLowerCase());
      return matchesSearch && matchesTransport;
    });
  }, [search, transportFilter]);
  const visiblePorts = showAllPorts ? filteredPorts : filteredPorts.slice(0, 10);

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

  // Switch layer and always start reading from the top of the new layer.
  const selectLayer = (n: number) => {
    setActiveLayer(n);
    bodyRef.current?.scrollTo({ top: 0 });
    // Below xl the page itself scrolls (no side panel), so bring the panel back into view.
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
        .osi-scroll { scrollbar-width: thin; scrollbar-color: #10a37f #121113; scroll-behavior: smooth; }
        .osi-scroll::-webkit-scrollbar { width: 10px; height: 10px; }
        .osi-scroll::-webkit-scrollbar-track { background: #121113; border-radius: 9999px; margin: 6px 0; }
        .osi-scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg, #19c37d, #10a37f); border-radius: 9999px; border: 2px solid #121113; }
        .osi-scroll::-webkit-scrollbar-thumb:hover { background: #34d399; }
      `}</style>
      <div className="mx-auto max-w-6xl pb-16">
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-sm text-[#8e8ea0]">
          <Link href="/networking" className="transition hover:text-[#10a37f]">Networking</Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#c5c5d2]">OSI & TCP/IP Model</span>
        </nav>

        {/* HERO */}
        <header className="relative overflow-hidden rounded-3xl border-2 border-[#2d2d30] bg-[#121113] p-6 md:p-9 xl:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#10a37f]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#10a37f]/30 bg-[#10a37f]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#10a37f]">Networking · Module 02</span>
              <span className="rounded-full bg-[#202123] px-3 py-1 text-xs font-semibold text-[#a1a1aa]">Foundations</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight md:text-5xl xl:text-6xl">The OSI & TCP/IP Model</h1>
            <p className="mt-5 text-lg leading-8 text-[#c5c5d2]">
              Seven layers. One job each. Learn what every layer does, how to use it to fix network problems, and where attackers look.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => goToSection("layers")} className="rounded-xl bg-[#4ade80] px-5 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Explore the 7 layers <span aria-hidden="true">→</span></button>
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
          <SectionHeading eyebrow="01 · Core idea" title="What is the OSI model?" description="OSI means Open Systems Interconnection. It splits network communication into 7 layers. Each layer does one small job." />
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <Card>
              <h3 className="text-lg font-bold text-[#10a37f]">Quick facts</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li>• It is a reference model.</li>
                <li>• Made by ISO in 1984.</li>
                <li>• It is a common standard for network devices.</li>
                <li>• It is multi-vendor, so devices from different companies can talk.</li>
              </ul>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-cyan-300">Why we need it</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li>• Different vendors can communicate.</li>
                <li>• It shows how data travels over a network.</li>
                <li>• Engineers can find the problem layer by layer.</li>
                <li>• It is a very good tool for troubleshooting.</li>
              </ul>
            </Card>
            <Card className="lg:col-span-2 xl:col-span-1">
              <h3 className="text-lg font-bold text-purple-300">OSI vs TCP/IP</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li>• OSI has 7 layers. It is the detailed teaching model.</li>
                <li>• TCP/IP has 4 layers. It is what the internet really uses.</li>
                <li>• See the TCP/IP section below for the mapping.</li>
              </ul>
            </Card>
          </div>
          <Card className="mt-4 border-[#10a37f]/30 bg-[#10a37f]/5">
            <h3 className="font-bold text-[#10a37f]">Easy way to remember the 7 layers</h3>
            <p className="mt-3 text-sm leading-7 text-[#c5c5d2]">Split them into two groups.</p>
            <div className="mt-3 grid gap-3 text-sm leading-6 text-[#c5c5d2] lg:grid-cols-2">
              <div className="rounded-xl bg-[#121113] p-4">
                <p className="font-bold text-[#ececf1]">Top 3 (7, 6, 5): about the app and its data</p>
                <p className="mt-1">Application → Presentation → Session</p>
              </div>
              <div className="rounded-xl bg-[#121113] p-4">
                <p className="font-bold text-[#ececf1]">Bottom 4 (4, 3, 2, 1): about delivery</p>
                <p className="mt-1">Transport → Network → Data Link → Physical</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-7 text-[#a1a1aa]">The top number is 7 and the bottom is 1. Data goes <span className="font-semibold text-[#ececf1]">down</span> (7 to 1) when you send, and <span className="font-semibold text-[#ececf1]">up</span> (1 to 7) when you receive.</p>
          </Card>
        </section>

        {/* 02 LAYERS: diagram left, content in a side panel */}
        <section id="layers" className="scroll-mt-20 py-6">
          <SectionHeading compact eyebrow="02 · Layer explorer" title="Explore all seven layers" description="Pick a layer. Its notes open in the panel and always start from the top." />

          {/* Mobile layer picker (diagram is hidden on small screens) */}
          <div className="sticky top-[4.5rem] z-20 mb-4 flex gap-2 overflow-x-auto rounded-xl border border-[#2d2d30] bg-[#171717]/95 p-2 backdrop-blur xl:hidden">
            {layers.map((l) => (
              <button
                key={l.number}
                onClick={() => selectLayer(l.number)}
                aria-pressed={activeLayer === l.number}
                className="shrink-0 rounded-xl border-2 px-3 py-2 text-sm font-bold transition"
                style={{
                  borderColor: activeLayer === l.number ? l.color : "#3e3f4b",
                  backgroundColor: activeLayer === l.number ? `${l.color}22` : "transparent",
                  color: activeLayer === l.number ? l.color : "#c5c5d2",
                }}
              >
                {l.number} · {l.name}
              </button>
            ))}
          </div>

          <div className="grid gap-5 xl:h-[calc(100vh-13rem)] xl:min-h-[520px] xl:grid-cols-[380px_minmax(0,1fr)]">
            <div className="hidden rounded-2xl border-2 border-[#2d2d30] bg-[#202123] p-4 xl:block xl:overflow-y-auto osi-scroll">
              <OsiStack activeLayer={activeLayer} onSelect={selectLayer} />
            </div>

            <div
              ref={panelRef}
              className="flex min-h-0 scroll-mt-36 flex-col rounded-2xl border-2 bg-[#202123]"
              style={{ borderColor: `${layer.color}88` }}
              aria-live="polite"
            >
              <div className="shrink-0 border-b border-[#2d2d30] p-5 md:px-7">
                <p className="text-sm font-bold uppercase tracking-widest" style={{ color: layer.color }}>Layer {layer.number}</p>
                <h3 className="mt-1 text-2xl font-bold md:text-3xl">{layer.name} Layer</h3>
                <p className="mt-1 text-[#a1a1aa]">{layer.short}</p>
              </div>

              <div ref={bodyRef} className="min-h-0 flex-1 space-y-8 p-5 md:px-7 md:py-6 xl:overflow-y-auto osi-scroll">
                {/* PDU */}
                <div className="rounded-2xl p-5" style={{ backgroundColor: `${layer.color}14`, border: `1px solid ${layer.color}55` }}>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#a1a1aa]">PDU (data unit) at this layer</p>
                  <p className="mt-1 text-2xl font-black" style={{ color: layer.color }}>{layer.pdu}</p>
                  <p className="mt-2 text-sm leading-6 text-[#c5c5d2]">{layer.pduNote}</p>
                  <p className="mt-3 text-xs leading-5 text-[#8e8ea0]">PDU means Protocol Data Unit. It is just the name of the data at that layer.</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {layers.map((l) => (
                      <button
                        key={l.number}
                        onClick={() => selectLayer(l.number)}
                        className="rounded-lg border px-2.5 py-1 text-xs font-semibold transition hover:brightness-125"
                        style={{
                          borderColor: l.number === layer.number ? l.color : "#3e3f4b",
                          backgroundColor: l.number === layer.number ? `${l.color}30` : "transparent",
                          color: l.number === layer.number ? l.color : "#a1a1aa",
                        }}
                      >
                        L{l.number} {l.pdu.split(" ")[0]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 1 */}
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: layer.color }}>1.</span> What this layer does</h4>
                  <ul className="mt-3 space-y-2.5 text-[#c5c5d2]">
                    {layer.job.map((j) => (
                      <li key={j} className="flex gap-3 leading-7"><span style={{ color: layer.color }} aria-hidden="true">▸</span>{j}</li>
                    ))}
                  </ul>
                </div>

                {/* 2 */}
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: layer.color }}>2.</span> Think of it like this</h4>
                  <p className="mt-3 rounded-xl bg-[#121113] p-5 leading-7 text-[#ececf1]">{layer.analogy}</p>
                </div>

                {/* 3 */}
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: layer.color }}>3.</span> Example, step by step</h4>
                  <ol className="mt-3 space-y-3">
                    {layer.steps.map((st, i) => (
                      <li key={st} className="flex items-start gap-3 leading-7 text-[#c5c5d2]">
                        <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-zinc-950" style={{ backgroundColor: layer.color }}>{i + 1}</span>
                        {st}
                      </li>
                    ))}
                  </ol>
                </div>

                {/* 4 */}
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: layer.color }}>4.</span> Study notes</h4>
                  <div className="mt-3 space-y-4">
                    {layer.deep.map((b) => <BlockList key={b.title} block={b} color={layer.color} />)}
                  </div>
                </div>

                {/* 5 */}
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: layer.color }}>5.</span> Protocols, terms and devices</h4>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {layer.examples.map((e) => <span key={e} className="rounded-lg border border-[#3e3f4b] bg-[#121113] px-3 py-1.5 text-sm text-[#c5c5d2]">{e}</span>)}
                  </div>
                  <p className="mt-3 text-sm leading-6 text-[#a1a1aa]"><span className="font-semibold text-[#ececf1]">Devices:</span> {layer.device}</p>
                </div>

                {/* 6 */}
                <div>
                  <h4 className="text-lg font-bold"><span style={{ color: layer.color }}>6.</span> In real life</h4>
                  <div className="mt-3 space-y-4">
                    <div className="border-l-2 border-cyan-400 pl-4">
                      <p className="font-bold text-cyan-300">Troubleshooting</p>
                      <p className="mt-1 text-sm leading-7 text-[#a1a1aa]">{layer.troubleshoot}</p>
                    </div>
                    <div className="border-l-2 border-rose-400 pl-4">
                      <p className="font-bold text-rose-300">Penetration testing</p>
                      <p className="mt-1 text-sm leading-7 text-[#a1a1aa]">{layer.pentest}</p>
                      <p className="mt-2 text-xs leading-5 text-[#8e8ea0]">Common attacks: {layer.attack}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#2d2d30] px-5 py-3 md:px-7">
                <p className="text-sm font-bold text-[#10a37f]">Remember: <span className="font-semibold text-[#ececf1]">{layer.revise}</span></p>
                <div className="flex gap-2">
                  <button disabled={layer.number === 7} onClick={() => selectLayer(layer.number + 1)} className="rounded-lg border-2 border-[#2d2d30] px-3 py-1.5 text-sm font-semibold transition enabled:hover:border-[#10a37f] disabled:opacity-30">↑ Above</button>
                  <button disabled={layer.number === 1} onClick={() => selectLayer(layer.number - 1)} className="rounded-lg border-2 border-[#2d2d30] px-3 py-1.5 text-sm font-semibold transition enabled:hover:border-[#10a37f] disabled:opacity-30">↓ Below</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 03 ENCAPSULATION */}
        <section id="encapsulation" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="03 · How data moves" title="Encapsulation and decapsulation" description="Each layer wraps the data with its own header, like putting a letter in an envelope, then in a bigger envelope." />
          <div className="mx-auto max-w-3xl rounded-2xl border-2 border-[#2d2d30] bg-[#202123] p-3 md:p-7">
            <EncapsulationDiagram />
          </div>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <Card>
              <span className="text-sm font-bold text-[#10a37f]">Sender</span>
              <h3 className="mt-1 text-lg font-bold">Encapsulation (going down)</h3>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li>1. The app creates the data.</li>
                <li>2. TCP adds ports (a segment).</li>
                <li>3. IP adds source and destination IP (a packet).</li>
                <li>4. Ethernet adds MAC addresses (a frame).</li>
                <li>5. The NIC sends bits.</li>
              </ol>
            </Card>
            <Card>
              <span className="text-sm font-bold text-cyan-300">Receiver</span>
              <h3 className="mt-1 text-lg font-bold">Decapsulation (going up)</h3>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li>1. The NIC reads bits.</li>
                <li>2. It checks the frame and removes the MAC header.</li>
                <li>3. IP checks the address and removes its header.</li>
                <li>4. TCP uses the port to pick the right program.</li>
                <li>5. The app reads the data.</li>
              </ol>
            </Card>
          </div>
        </section>

        {/* 04 TCP vs UDP */}
        <section id="transport" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="04 · Deep dive" title="Transport layer: TCP vs UDP" description="Layer 4 gets data to the right program on the right device. Ports pick the program." />
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-[#8e8ea0]">
                <tr>
                  <th className="px-3 py-3">Feature</th>
                  <th className="px-3 py-3 text-purple-300">TCP</th>
                  <th className="px-3 py-3 text-cyan-300">UDP</th>
                </tr>
              </thead>
              <tbody className="text-[#c5c5d2]">
                {[
                  ["Connection", "Connection-oriented", "Connectionless"],
                  ["Reliability", "Reliable", "Unreliable"],
                  ["Lost data", "Retransmitted", "Not retransmitted"],
                  ["Flow control", "Yes", "No"],
                  ["Error control", "Yes", "Only a checksum"],
                  ["Order of data", "Sequenced", "Not sequenced"],
                  ["Data style", "Byte stream", "Message stream"],
                  ["Think of it as", "A phone call", "Sending postcards"],
                ].map(([a, b, c]) => (
                  <tr key={a} className="border-t border-[#2d2d30]">
                    <td className="px-3 py-3 font-semibold text-[#ececf1]">{a}</td>
                    <td className="px-3 py-3">{b}</td>
                    <td className="px-3 py-3">{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="mt-4 grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
            <Card><HandshakeDiagram /></Card>
            <Card>
              <h3 className="text-lg font-bold">The TCP three-way handshake</h3>
              <ol className="mt-3 space-y-3 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-bold text-purple-300">1. SYN:</span> the PC says “I want to connect. My first sequence number is 100.”</li>
                <li><span className="font-bold text-purple-300">2. SYN + ACK:</span> the server says “OK. I start at 200. I expect your 101 next.”</li>
                <li><span className="font-bold text-purple-300">3. ACK:</span> the PC says “Got it. I send 101. I expect your 201 next.”</li>
              </ol>
              <div className="mt-4 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#a1a1aa]">
                <span className="font-bold text-[#10a37f]">Why it matters:</span> Port scanners use this handshake. A reply means the port is open. No reply or a reset means closed or filtered.
              </div>
            </Card>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Card>
              <h3 className="text-lg font-bold text-purple-300">TCP header fields</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-bold text-[#ececf1]">Source port (16 bit):</span> the sending application.</li>
                <li><span className="font-bold text-[#ececf1]">Destination port (16 bit):</span> the receiving application.</li>
                <li><span className="font-bold text-[#ececf1]">Sequence number (32 bit):</span> the first data byte of this segment. The receiver uses it to rebuild the data. The first one is the ISN (Initial Sequence Number).</li>
                <li><span className="font-bold text-[#ececf1]">Header length (4 bit):</span> TCP header is 20 bytes minimum, 60 bytes maximum.</li>
                <li><span className="font-bold text-[#ececf1]">Window size (16 bit):</span> how much unacknowledged data the receiver can accept. Range 0 to 65535. Window scaling can make it larger.</li>
                <li><span className="font-bold text-[#ececf1]">MSS:</span> Maximum Segment Size, the most data in one segment. Usually 1460 bytes on Ethernet.</li>
              </ul>
            </Card>
            <Card>
              <h3 className="text-lg font-bold text-cyan-300">UDP header and sockets</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-bold text-[#ececf1]">UDP header has only 4 fields:</span> source port, destination port, length, checksum.</li>
                <li><span className="font-bold text-[#ececf1]">Its PDU is a datagram.</span> Each datagram is sent on its own with no connection.</li>
                <li><span className="font-bold text-[#ececf1]">Socket</span> = IP address + port number, for example 10.0.0.5:443.</li>
                <li><span className="font-bold text-[#ececf1]">Multiplexing:</span> many apps send through one Layer 4 (many to one).</li>
                <li><span className="font-bold text-[#ececf1]">Demultiplexing:</span> Layer 4 hands data to the right app (one to many).</li>
              </ul>
            </Card>
          </div>
        </section>

        {/* 05 PORTS */}
        <section id="ports" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="05 · Quick reference" title="Common services and ports" description="Learn these defaults. Remember that admins can move a service to any port." />
          <Card className="p-4 md:p-6">
            <div className="flex flex-col gap-3 lg:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">Search services and ports</span>
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8e8ea0]" aria-hidden="true">⌕</span>
                <input value={search} onChange={(e) => { setSearch(e.target.value); setShowAllPorts(true); }} placeholder="Search DNS, 443, UDP, FTP…" className="w-full rounded-xl border-2 border-[#2d2d30] bg-[#121113] py-3 pl-11 pr-4 text-sm text-[#ececf1] outline-none transition placeholder:text-[#71717a] focus:border-[#10a37f]" />
              </label>
              <div className="flex gap-2">
                {["All", "TCP", "UDP"].map((f) => (
                  <button key={f} onClick={() => { setTransportFilter(f); setShowAllPorts(true); }} className={`rounded-xl px-4 py-3 text-sm font-bold transition ${transportFilter === f ? "bg-[#10a37f] text-zinc-950" : "border-2 border-[#2d2d30] text-[#c5c5d2] hover:border-[#10a37f]"}`}>{f}</button>
                ))}
              </div>
            </div>
            <div className="mt-5 overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                  <tr><th className="px-4 py-4 font-bold">Service</th><th className="px-4 py-4 font-bold">Port</th><th className="px-4 py-4 font-bold">Transport</th><th className="px-4 py-4 font-bold">Notes</th></tr>
                </thead>
                <tbody>
                  {visiblePorts.map((p) => (
                    <tr key={p.service} className="border-t border-[#2d2d30] align-top transition hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-semibold">{p.service}</td>
                      <td className="px-4 py-3 font-mono font-bold text-[#10a37f]">{p.port}</td>
                      <td className="px-4 py-3 text-cyan-200">{p.transport}</td>
                      <td className="max-w-sm px-4 py-3 leading-6 text-[#a1a1aa]">{p.notes}</td>
                    </tr>
                  ))}
                  {visiblePorts.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-[#8e8ea0]">No match. Try another search.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[#8e8ea0]">Showing {visiblePorts.length} of {filteredPorts.length}.</p>
              {filteredPorts.length > 10 && (
                <button onClick={() => setShowAllPorts(!showAllPorts)} className="rounded-xl border-2 border-[#2d2d30] px-4 py-2 text-sm font-semibold transition hover:border-[#10a37f]">{showAllPorts ? "Show fewer" : "Show all"}</button>
              )}
            </div>
          </Card>
          <Card className="mt-5 border-amber-300/20 bg-amber-300/5">
            <h3 className="font-bold text-amber-200">Common mistakes</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#c5c5d2]">
              <li>DNS uses both UDP and TCP on port 53.</li>
              <li>SSL and TLS are not separate services on port 443. They protect HTTP. SSL is obsolete, so use TLS.</li>
              <li>HTTPS is usually TCP 443. HTTP/3 uses UDP 443.</li>
              <li>SNMP: 161 is for queries to the agent. 162 is for traps sent to the manager.</li>
              <li>A port number does not prove which software is listening.</li>
              <li>Ports belong to Layer 4, even if the service is Layer 7.</li>
            </ul>
          </Card>
        </section>

        {/* 06 TCP/IP */}
        <section id="tcpip" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="06 · The real-world model" title="TCP/IP model" description="TCP/IP is the model the internet actually runs on. It has four layers. It grew out of ARPA / US DoD research and was built for internet communication." />
          <div className="grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
            <Card><TcpIpMap /></Card>
            <Card>
              <h3 className="text-lg font-bold">The 4 layers</h3>
              <ol className="mt-3 space-y-3 text-sm leading-6 text-[#c5c5d2]">
                <li><span className="font-bold text-[#10a37f]">1. Application:</span> OSI layers 7, 6, 5 in one. HTTP, DNS, SSH.</li>
                <li><span className="font-bold text-fuchsia-300">2. Transport:</span> TCP and UDP.</li>
                <li><span className="font-bold text-amber-300">3. Internet:</span> IP, ICMP, routing.</li>
                <li><span className="font-bold text-rose-300">4. Network Access:</span> OSI layers 2 and 1 in one. Ethernet, Wi-Fi, cables.</li>
              </ol>
              <div className="mt-4 rounded-xl bg-[#121113] p-4 text-sm leading-6 text-[#a1a1aa]">
                <span className="font-bold text-[#10a37f]">Study tip:</span> Use OSI to learn and to talk about problems. Use TCP/IP to understand real protocols.
              </div>
            </Card>
          </div>
        </section>

        {/* 07 TROUBLESHOOTING */}
        <section id="troubleshooting" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="07 · Apply the model" title="Troubleshoot from the bottom up" description="Start at Layer 1. Test one layer at a time. Move up only when the layer below works." />
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {[
              { layer: "L1 · Physical", color: "#94a3b8", q: "Is there a link?", tip: "Check cable, Wi-Fi, link lights, power.", cmds: ["ip link", "ipconfig"] },
              { layer: "L2 · Data Link", color: "#fb7185", q: "Can I reach the local network?", tip: "Check VLAN, switch port, and ARP entries.", cmds: ["arp -a", "ip neigh"] },
              { layer: "L3 · Network", color: "#fbbf24", q: "Do I have a route?", tip: "Check IP, mask, gateway. Ping the gateway, then 8.8.8.8.", cmds: ["ping 8.8.8.8", "traceroute host", "ip route"] },
              { layer: "L4 · Transport", color: "#f0abfc", q: "Is the port open?", tip: "Check the service is listening and the firewall allows it.", cmds: ["nc -zv host 443", "ss -tulpn"] },
              { layer: "L5–6 · Session / TLS", color: "#22d3ee", q: "Does TLS work?", tip: "Check the certificate, expiry, hostname, and TLS version.", cmds: ["openssl s_client -connect host:443"] },
              { layer: "L7 · Application", color: "#34d399", q: "Does the app answer correctly?", tip: "Check DNS, status codes, headers, logs, and login.", cmds: ["nslookup host", "curl -v https://host"] },
            ].map((s, i) => (
              <Card key={s.layer}>
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-zinc-950" style={{ backgroundColor: s.color }}>{i + 1}</span>
                  <span className="text-sm font-bold" style={{ color: s.color }}>{s.layer}</span>
                </div>
                <h3 className="mt-3 text-lg font-bold">{s.q}</h3>
                <p className="mt-2 text-sm leading-6 text-[#a1a1aa]">{s.tip}</p>
                <div className="mt-3 flex flex-wrap gap-2">{s.cmds.map((c) => <Cmd key={c}>{c}</Cmd>)}</div>
              </Card>
            ))}
          </div>

          <Card className="mt-5">
            <h3 className="text-xl font-bold">Symptom → likely layer</h3>
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#2d2d30]">
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]"><tr><th className="px-4 py-3">Symptom</th><th className="px-4 py-3">Look at</th></tr></thead>
                <tbody className="text-[#c5c5d2]">
                  {[
                    ["No link light, “network cable unplugged”", "Layer 1"],
                    ["Wi-Fi connected but no IP address", "Layer 2 / DHCP"],
                    ["Can ping the router, not the internet", "Layer 3 (gateway, routes)"],
                    ["Packet dies with “TTL expired”", "Layer 3 (routing loop or too many hops)"],
                    ["Ping works, website times out", "Layer 4 (port, firewall)"],
                    ["Certificate warning in the browser", "Layer 6 (TLS)"],
                    ["Logged out again and again", "Layer 5 (session)"],
                    ["Website loads but shows a 500 error", "Layer 7 (app)"],
                  ].map(([a, b]) => (
                    <tr key={a} className="border-t border-[#2d2d30]"><td className="px-4 py-3">{a}</td><td className="px-4 py-3 font-semibold text-[#10a37f]">{b}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        {/* 08 PENTEST */}
        <section id="pentest" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="08 · Security view" title="Using OSI in penetration testing" description="Pentesters move through the layers too. They ask: what can I reach, what runs there, and what can it be made to do?" />
          <Card className="border-rose-400/30 bg-rose-400/5">
            <p className="text-sm leading-6 text-[#c5c5d2]"><span className="font-bold text-rose-300">Rule one:</span> only test systems you own or have written permission to test.</p>
          </Card>
          <div className="mt-4 grid gap-4 xl:grid-cols-4">
            {[
              { step: "1", layer: "Layer 3", title: "Find live hosts", text: "Which IPs are alive in the network?", cmd: "nmap -sn 192.168.1.0/24" },
              { step: "2", layer: "Layer 4", title: "Find open ports", text: "Which doors are open on each host?", cmd: "nmap -p- target" },
              { step: "3", layer: "Layer 7", title: "Identify services", text: "What software and version is behind each port?", cmd: "nmap -sV target" },
              { step: "4", layer: "Layers 5–7", title: "Test the app", text: "Check logins, sessions, inputs, and permissions.", cmd: "Burp Suite / curl" },
            ].map((s) => (
              <Card key={s.step}>
                <span className="text-xs font-black text-[#10a37f]">STEP {s.step} · {s.layer}</span>
                <h3 className="mt-2 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#a1a1aa]">{s.text}</p>
                <div className="mt-3"><Cmd>{s.cmd}</Cmd></div>
              </Card>
            ))}
          </div>
          <Card className="mt-4">
            <h3 className="text-xl font-bold">Attack ideas by layer</h3>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {layers.map((l) => (
                <div key={l.number} className="flex gap-3 rounded-xl bg-[#121113] p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-black" style={{ color: l.color, backgroundColor: `${l.color}22` }}>{l.number}</span>
                  <div>
                    <p className="text-sm font-bold">{l.name}</p>
                    <p className="mt-1 text-sm leading-6 text-[#a1a1aa]">{l.attack}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="mt-4 border-[#10a37f]/30 bg-[#10a37f]/5">
            <h3 className="font-bold text-[#10a37f]">Key idea</h3>
            <p className="mt-2 text-sm leading-7 text-[#c5c5d2]">Open port 443 only proves something is reachable. It does not prove a bug exists. Identify the service, then test what it allows.</p>
          </Card>
        </section>

        {/* 09 REVISION */}
        <section id="revise" className="scroll-mt-20 py-12 md:py-16">
          <SectionHeading eyebrow="09 · Revise" title="Cheat sheet and quick quiz" description="Read this before an exam or an interview. Then test yourself." />
          <div className="overflow-x-auto rounded-2xl border-2 border-[#2d2d30] bg-[#202123]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-[#121113] text-xs uppercase tracking-wider text-[#8e8ea0]">
                <tr><th className="px-4 py-4">Layer</th><th className="px-4 py-4">Job</th><th className="px-4 py-4">PDU</th><th className="px-4 py-4">Device</th></tr>
              </thead>
              <tbody>
                {layers.map((l) => (
                  <tr key={l.number} className="border-t border-[#2d2d30]">
                    <td className="px-4 py-3 font-bold" style={{ color: l.color }}>{l.number} · {l.name}</td>
                    <td className="px-4 py-3 text-[#c5c5d2]">{l.revise.replace(/^Layer \d = /, "").replace(/\.$/, "")}</td>
                    <td className="px-4 py-3 text-[#a1a1aa]">{l.pdu}</td>
                    <td className="px-4 py-3 text-[#a1a1aa]">{l.device.split(",")[0]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Card className="mt-5 md:p-8">
            <h3 className="text-xl font-bold">Quick knowledge check</h3>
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
          <Link href="/networking/introduction" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#2d2d30] px-5 py-3 font-semibold text-[#c5c5d2] transition hover:border-[#10a37f] hover:text-white"><span aria-hidden="true">←</span> Back to introduction</Link>
          <div className="text-center md:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-[#8e8ea0]">Up next</p>
            <p className="mt-1 text-sm text-[#c5c5d2]">IP addresses (IPv4 & IPv6)</p>
          </div>
          <Link href="/networking/ip-addressing" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4ade80] px-6 py-3 font-bold text-zinc-950 transition hover:bg-[#22c55e] active:bg-[#16a34a]">Next module <span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </div>
  );
}
