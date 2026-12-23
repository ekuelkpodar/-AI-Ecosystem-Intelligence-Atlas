"use client";
import Link from "next/link";
import { useState } from "react";
import { Annotated, type Part } from "./annotated";
import { Illustrative } from "../ui";

const C = { si: "#c9d3e3", logic: "#4f7fc4", mem: "#2a9d96", sub: "#c49a2c", heat: "#9aa5b1", green: "#4f9a5a", violet: "#8a63cf", amber: "#e0a84a", rose: "#d9708a", paper: "#efe9dc" };

// ---------- V5: wafer → die → package → board → server ----------
export function ChipAnatomy() {
  const parts: Part[] = [
    { id: "wafer", label: "Silicon wafer", x: 20, y: 60, w: 100, h: 100, rx: 50, fill: C.si, desc: "A thin, polished disc of ultra-pure crystalline silicon. Hundreds of identical chips are built on one wafer at the same time, layer by layer." },
    { id: "devices", label: "Patterned devices", x: 140, y: 80, w: 90, h: 60, fill: "#9db4d8", desc: "Repeated cycles of deposition, lithography, etching and inspection build billions of transistors and many layers of copper wiring on the wafer surface." },
    { id: "die", label: "Die", x: 250, y: 90, w: 60, h: 40, fill: C.logic, text: "#fff", desc: "After testing, the wafer is cut (diced) into individual rectangles called dies. Each die is one chip — for example a GPU's logic die." },
    { id: "package", label: "Package", x: 330, y: 75, w: 90, h: 70, fill: C.sub, desc: "The package protects the die and connects its tiny contacts to the outside world. Advanced packages place logic and memory dies side by side on an interposer." },
    { id: "board", label: "Board / module", x: 440, y: 60, w: 80, h: 100, fill: C.green, text: "#fff", desc: "The package is mounted on a circuit board or accelerator module with power delivery, voltage regulators and connectors." },
    { id: "server", label: "Server", x: 540, y: 40, w: 50, h: 140, fill: "#5b6475", text: "#fff", desc: "Several accelerator modules, host CPUs, memory, storage and network cards are installed in a server, which is placed in a rack in a data center." },
  ];
  return <Annotated title="From silicon wafer to server" parts={parts} width={600} height={220} steps={[{ label: "Wafer", ids: ["wafer"] }, { label: "Pattern devices", ids: ["devices"] }, { label: "Dice into dies", ids: ["die"] }, { label: "Package", ids: ["package"] }, { label: "Mount on board", ids: ["board"] }, { label: "Install in server", ids: ["server"] }]}
    extra={<g stroke="#94a3b8" strokeWidth="2" markerEnd="url(#ca)"><defs><marker id="ca" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="#94a3b8" /></marker></defs>{[[120, 110, 138], [230, 110, 248], [310, 110, 328], [420, 110, 438], [520, 110, 538]].map(([a, y, b]) => <line key={a} x1={a} y1={y} x2={b} y2={y} />)}</g>} />;
}

// ---------- V5: fab process loop ----------
export function FabProcess() {
  const parts: Part[] = [
    { id: "dep", label: "Deposition", x: 230, y: 20, w: 140, h: 44, fill: C.green, text: "#fff", desc: "Thin films of insulators, metals or semiconductors are added to the wafer surface (CVD, PVD, ALD). ALD builds films one atomic layer at a time for precise thickness control." },
    { id: "resist", label: "Photoresist coat", x: 420, y: 80, w: 150, h: 44, fill: C.amber, desc: "A light-sensitive chemical (photoresist) is spun onto the wafer so a pattern can be recorded in it." },
    { id: "litho", label: "Lithography", x: 420, y: 170, w: 150, h: 44, fill: C.logic, text: "#fff", desc: "A scanner projects the circuit pattern from a mask (reticle) onto the resist using deep-ultraviolet (DUV, 193 or 248 nm) or extreme-ultraviolet (EUV, 13.5 nm) light. Shorter wavelengths allow finer features." },
    { id: "etch", label: "Etch & clean", x: 230, y: 230, w: 140, h: 44, fill: C.rose, desc: "Where the developed resist leaves the surface exposed, plasma or chemical etching removes material, transferring the pattern into the film. The wafer is then cleaned." },
    { id: "metro", label: "Inspection & metrology", x: 20, y: 170, w: 170, h: 44, fill: C.violet, text: "#fff", desc: "Tools measure feature sizes, film thickness and alignment, and look for defects, so problems are caught early. Data feeds back to adjust earlier steps." },
    { id: "repeat", label: "Repeat for many layers", x: 30, y: 80, w: 160, h: 44, fill: C.paper, desc: "Modern chips need many layers, so this loop is repeated many times. Afterwards, wafers are tested, diced and sent to packaging. (Conceptual overview only — no process recipes.)" },
  ];
  return <Annotated title="Inside a fab: the patterning loop" parts={parts} width={600} height={290}
    extra={<g fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3"><ellipse cx="300" cy="148" rx="215" ry="110" /></g>} />;
}

// ---------- V5: advanced package cutaway ----------
export function PackageCutaway() {
  const parts: Part[] = [
    { id: "lid", label: "Heat spreader / lid", x: 40, y: 20, w: 520, h: 26, fill: C.heat, desc: "A metal lid spreads heat from the dies to the cooling system (cold plate or heat sink). Thermal interface material fills the gap." },
    { id: "hbm1", label: "HBM stack", x: 60, y: 60, w: 90, h: 110, fill: C.mem, text: "#fff", desc: "High Bandwidth Memory: several DRAM dies stacked vertically and connected by through-silicon vias (TSVs), with a very wide interface placed millimetres from the logic die." },
    { id: "logic", label: "Logic die (GPU/ASIC)", x: 180, y: 80, w: 240, h: 90, fill: C.logic, text: "#fff", desc: "The compute die containing the processing cores, caches and memory controllers. Large designs may be split into several smaller dies (chiplets)." },
    { id: "hbm2", label: "HBM stack", x: 450, y: 60, w: 90, h: 110, fill: C.mem, text: "#fff", desc: "More memory stacks on the other side; more stacks give more capacity and aggregate bandwidth." },
    { id: "bumps", label: "Micro-bumps", x: 60, y: 172, w: 480, h: 8, fill: "#6b7280", desc: "Tiny solder or copper connections join the dies to the interposer with very fine pitch." },
    { id: "interposer", label: "Silicon interposer / bridge", x: 40, y: 182, w: 520, h: 26, fill: C.si, desc: "A layer with very dense wiring that connects logic and memory dies side by side ('2.5D' integration). Some designs use small embedded bridges instead of a full interposer." },
    { id: "substrate", label: "Package substrate", x: 20, y: 212, w: 560, h: 38, fill: C.sub, desc: "A multilayer organic substrate that fans out connections and power from the interposer to the board." },
    { id: "balls", label: "Solder balls to board", x: 20, y: 254, w: 560, h: 14, fill: "#a3a3a3", desc: "An array of solder balls attaches the package to the circuit board or module." },
  ];
  return <Annotated title="Cutaway of an advanced (2.5D) accelerator package" parts={parts} width={600} height={280} caption="Generic, simplified cross-section. Not to scale and not any specific product." />;
}

// ---------- V5: simplified GPU architecture ----------
export function GpuArchitecture() {
  const sm: Part[] = Array.from({ length: 8 }, (_, i) => ({ id: `sm${i}`, label: i === 0 ? "Compute block" : "Compute block", x: 110 + (i % 4) * 100, y: 40 + Math.floor(i / 4) * 80, w: 90, h: 70, fill: C.logic, text: "#fff", desc: "A compute block (often called a streaming multiprocessor or compute unit) contains many simple arithmetic lanes plus matrix (tensor) units, registers and a small fast shared memory/L1 cache. Thousands of threads run in parallel across blocks." }));
  const parts: Part[] = [
    ...sm.slice(0, 1).map((p) => ({ ...p, label: "Compute block (×N)" })), ...sm.slice(1),
    { id: "regs", label: "Registers & L1/shared", x: 110, y: 205, w: 190, h: 30, fill: "#9db4d8", desc: "Each block's registers and L1/shared memory are the fastest storage. Good kernels reuse data here to avoid trips to slower memory." },
    { id: "l2", label: "L2 cache", x: 310, y: 205, w: 190, h: 30, fill: "#7aa0d4", desc: "A larger shared cache serving all compute blocks; it reduces traffic to off-chip HBM." },
    { id: "mc1", label: "Memory controllers", x: 110, y: 245, w: 390, h: 24, fill: C.violet, text: "#fff", desc: "Memory controllers move data between the chip and HBM stacks. Memory bandwidth often limits AI workloads more than raw arithmetic does." },
    { id: "hbmL", label: "HBM", x: 20, y: 60, w: 70, h: 180, fill: C.mem, text: "#fff", desc: "High Bandwidth Memory holds model weights, activations and (for inference) the KV cache. Capacity limits how large a model fits; bandwidth limits how fast weights can be read." },
    { id: "hbmR", label: "HBM", x: 520, y: 60, w: 70, h: 180, fill: C.mem, text: "#fff", desc: "Additional HBM stacks provide more capacity and bandwidth." },
    { id: "link", label: "Chip-to-chip links & host interface", x: 110, y: 6, w: 390, h: 26, fill: C.green, text: "#fff", desc: "High-speed links connect multiple accelerators in a server, and a host interface (e.g. PCIe) connects to the CPU. Scaling across many servers adds a cluster network (Ethernet or InfiniBand)." },
  ];
  return <Annotated title="Simplified GPU architecture" parts={parts} width={610} height={280} />;
}

// ---------- V6: AI infrastructure anatomy ----------
export function DatacenterAnatomy() {
  const parts: Part[] = [
    { id: "grid", label: "Grid & on-site power", x: 10, y: 20, w: 120, h: 50, fill: C.amber, desc: "Electricity arrives from the grid (and sometimes on-site generation). Transformers step voltage down. Power (kW, MW) is a rate; energy (kWh, MWh) is power × time." },
    { id: "ups", label: "UPS & batteries", x: 10, y: 90, w: 120, h: 50, fill: "#e8c27a", desc: "Uninterruptible power supplies and batteries bridge short outages and smooth power quality until backup generation starts." },
    { id: "pdu", label: "Power distribution", x: 10, y: 160, w: 120, h: 50, fill: "#f0d9a8", desc: "Switchgear and power distribution units deliver power to each rack. Every conversion step loses some energy as heat." },
    { id: "rack", label: "Rack", x: 160, y: 20, w: 200, h: 250, fill: "#e5e7eb", desc: "A rack holds many servers, power shelves and switches. AI racks can draw far more power per rack than traditional IT, which drives liquid cooling adoption." },
    { id: "cpu", label: "Host CPU", x: 175, y: 45, w: 80, h: 34, fill: "#5b6475", text: "#fff", desc: "The host CPU runs the operating system, feeds data to accelerators, and handles orchestration and preprocessing." },
    { id: "acc", label: "Accelerators + HBM", x: 265, y: 45, w: 85, h: 80, fill: C.logic, text: "#fff", desc: "GPUs or other accelerators perform the matrix math. Compute throughput (FLOP/s), memory capacity (GB), memory bandwidth (GB/s) and latency are different properties — any of them can be the bottleneck." },
    { id: "dram", label: "System memory", x: 175, y: 88, w: 80, h: 37, fill: C.mem, text: "#fff", desc: "Server DRAM holds data for the CPU and staging buffers for the accelerators." },
    { id: "storage", label: "Storage (SSD)", x: 175, y: 135, w: 175, h: 34, fill: "#7c8794", text: "#fff", desc: "Local NVMe SSDs and networked storage hold datasets and model checkpoints. Slow data loading can leave expensive accelerators idle." },
    { id: "nic", label: "NICs / interconnect", x: 175, y: 178, w: 175, h: 34, fill: C.green, text: "#fff", desc: "Network interface cards connect each server to the cluster fabric. Distributed training exchanges gradients constantly, so network bandwidth and latency directly affect throughput." },
    { id: "net", label: "Cluster network", x: 390, y: 20, w: 200, h: 50, fill: "#6fb27a", desc: "Switches and optical links (Ethernet or InfiniBand) connect thousands of accelerators. This is why accelerator count alone doesn't determine training speed: communication and utilization matter too." },
    { id: "sched", label: "Scheduler & runtime", x: 390, y: 90, w: 200, h: 50, fill: C.violet, text: "#fff", desc: "Cluster schedulers (e.g. Slurm, Kubernetes) assign jobs to hardware; runtimes and compilers (e.g. CUDA, ROCm, XLA) turn model code into efficient kernels." },
    { id: "serve", label: "Model serving", x: 390, y: 160, w: 200, h: 50, fill: "#a58ad8", desc: "Inference servers batch requests, manage the KV cache and return results to applications, trading off latency and throughput." },
    { id: "cool", label: "Cooling & heat rejection", x: 160, y: 285, w: 430, h: 34, fill: "#8fc3e8", desc: "Nearly all electricity used by IT equipment becomes heat. Air, direct-to-chip liquid or immersion systems move heat to chillers, cooling towers or dry coolers. Water use depends on the design and climate." },
  ];
  return <Annotated title="Anatomy of AI infrastructure: power → server → cluster → service" parts={parts} width={600} height={330} />;
}

// ---------- V6: cooling comparison ----------
export function CoolingCompare() {
  const [m, setM] = useState<"air" | "d2c" | "immersion">("air");
  const info = {
    air: { name: "Air cooling", body: "Fans push cool air through servers; hot air is exhausted to a hot aisle and cooled by air handlers. Simple and familiar, but air carries little heat per volume, so very dense racks become hard to cool.", color: "#9bd0f5" },
    d2c: { name: "Direct-to-chip liquid", body: "Cold plates sit on the hottest chips and liquid flows through them, carrying heat to a coolant distribution unit. Liquids carry far more heat per volume than air, supporting denser racks. Remaining components may still be air-cooled.", color: "#3b82c4" },
    immersion: { name: "Immersion", body: "Whole servers are submerged in a non-conductive (dielectric) fluid that absorbs heat from all components. Very effective heat capture, but requires special tanks, fluids and maintenance procedures.", color: "#1e5a8a" },
  }[m];
  return (
    <figure className="rounded-xl border border-paper-3 bg-white p-3">
      <figcaption className="mb-2 text-sm font-semibold text-navy">How do the three main cooling approaches differ?</figcaption>
      <div role="tablist" className="mb-3 inline-flex rounded-lg border border-paper-3 p-0.5 text-sm">
        {(["air", "d2c", "immersion"] as const).map((k) => <button key={k} role="tab" aria-selected={m === k} onClick={() => setM(k)} className={`rounded-md px-3 py-1 ${m === k ? "bg-navy text-white" : "text-muted"}`}>{k === "air" ? "Air" : k === "d2c" ? "Direct-to-chip" : "Immersion"}</button>)}
      </div>
      <div className="grid items-center gap-4 md:grid-cols-[260px_1fr]">
        <svg viewBox="0 0 260 160" className="w-full" role="img" aria-label={`${info.name} schematic`}>
          {m === "immersion" && <rect x="20" y="40" width="220" height="110" rx="6" fill={info.color} opacity="0.35" />}
          <rect x="50" y="60" width="160" height="70" rx="4" fill="#e5e7eb" stroke="#64748b" />
          <rect x="105" y="78" width="50" height="34" fill="#4f7fc4" />
          {m === "d2c" && <><rect x="100" y="70" width="60" height="10" fill={info.color} /><path d="M100 75 H30 V20 M160 75 H230 V20" stroke={info.color} strokeWidth="4" fill="none" /></>}
          {m === "air" && <g stroke={info.color} strokeWidth="3" fill="none">{[70, 95, 120].map((y) => <path key={y} d={`M10 ${y} H45 M215 ${y} H250`} markerEnd="url(#arrA)" />)}<defs><marker id="arrA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill={info.color} /></marker></defs></g>}
          <text x="130" y="150" textAnchor="middle" fontSize="11" fill="#14213d">{info.name}</text>
        </svg>
        <div><div className="font-semibold text-navy">{info.name}</div><p className="mt-1 text-sm">{info.body}</p><p className="mt-2 text-xs text-muted">Water and energy impact depend on the whole facility (heat rejection method, climate, utilization) and are not comparable without site-specific measured data.</p></div>
      </div>
      <Illustrative />
    </figure>
  );
}

// ---------- V7: training vs inference ----------
export function TrainingVsInference() {
  const parts: Part[] = [
    { id: "data", label: "Training data", x: 20, y: 30, w: 110, h: 44, fill: C.amber, desc: "Large datasets of examples (text, images, sensor logs) — curated, cleaned and tokenized." },
    { id: "fwd", label: "Forward pass", x: 150, y: 30, w: 110, h: 44, fill: C.logic, text: "#fff", desc: "The model computes predictions from inputs using its current weights." },
    { id: "loss", label: "Loss", x: 280, y: 30, w: 90, h: 44, fill: C.rose, desc: "A loss function measures how wrong the predictions are." },
    { id: "bwd", label: "Backward pass & update", x: 390, y: 30, w: 190, h: 44, fill: C.violet, text: "#fff", desc: "Backpropagation computes gradients and an optimizer updates the weights. Training repeats this over many batches on many accelerators — compute-, memory- and network-intensive, run for days or weeks." },
    { id: "weights", label: "Trained weights", x: 230, y: 110, w: 140, h: 40, fill: C.green, text: "#fff", desc: "The result of training: a fixed set of parameters that is deployed for use." },
    { id: "req", label: "User request", x: 20, y: 190, w: 110, h: 44, fill: C.amber, desc: "At inference time a prompt or input arrives from an application." },
    { id: "infer", label: "Forward pass only", x: 150, y: 190, w: 170, h: 44, fill: C.logic, text: "#fff", desc: "Inference runs only the forward pass with frozen weights. Generating text runs it once per output token, reading the weights and KV cache each time — so memory bandwidth and latency matter most." },
    { id: "out", label: "Response", x: 340, y: 190, w: 110, h: 44, fill: C.mem, text: "#fff", desc: "The output is returned; serving systems batch many users' requests to use hardware efficiently while meeting latency targets." },
  ];
  return <Annotated title="Training vs inference" parts={parts} width={600} height={250}
    extra={<g fontSize="11" fill="#4f5a6e"><text x="20" y="18">TRAINING (learns weights, repeated over many batches)</text><text x="20" y="180">INFERENCE (uses fixed weights, per request)</text></g>} />;
}

// ---------- V7: robot pipeline ----------
export function RobotPipeline() {
  const parts: Part[] = [
    { id: "sensors", label: "Sensors", x: 10, y: 60, w: 100, h: 110, fill: C.amber, desc: "Cameras, LiDAR, radar, IMUs, wheel encoders and GNSS (e.g. GPS) receivers each measure part of the world, with different noise, range and failure modes." },
    { id: "fusion", label: "Sensor fusion", x: 130, y: 90, w: 90, h: 50, fill: "#e8c27a", desc: "Combines measurements, weighting each by how reliable it is (e.g. Kalman filters), to get a better estimate than any single sensor." },
    { id: "loc", label: "Localization", x: 240, y: 40, w: 100, h: 50, fill: C.green, text: "#fff", desc: "Estimates where the robot is: GNSS outdoors, plus maps, LiDAR/camera matching and inertial dead reckoning when satellite signals are weak." },
    { id: "perc", label: "Perception", x: 240, y: 140, w: 100, h: 50, fill: C.logic, text: "#fff", desc: "Detects and tracks objects, free space and lanes, often with neural networks." },
    { id: "plan", label: "Planning", x: 360, y: 90, w: 100, h: 50, fill: C.violet, text: "#fff", desc: "Chooses a safe path or action given goals, rules and predicted motion of others." },
    { id: "ctrl", label: "Control", x: 480, y: 90, w: 100, h: 50, fill: C.rose, desc: "Turns the plan into motor, steering or joint commands, correcting continuously (e.g. PID or model-predictive control)." },
    { id: "sim", label: "Simulation & testing", x: 240, y: 220, w: 340, h: 34, fill: C.paper, desc: "Simulators and recorded data are used to test behavior before and during deployment. This toy pipeline does not represent real vehicle safety systems." },
  ];
  return <Annotated title="Generic robot / autonomous system pipeline" parts={parts} width={600} height={265} />;
}

export function ValueChainMini() {
  const layers = ["Physical foundations", "Semiconductors", "Computing infrastructure", "Data & knowledge", "Computational intelligence", "AI engineering", "Intelligent systems", "Institutions & society"];
  const colors = ["#8a5a2b", "#8a6a10", "#356f3e", "#1f6f6a", "#2f6aa6", "#4a55b0", "#6d4bb0", "#94407f"];
  return (
    <figure className="rounded-xl border border-paper-3 bg-white p-3">
      <figcaption className="mb-2 text-sm font-semibold text-navy">The eight layers of the AI value chain</figcaption>
      <ol className="grid gap-1 sm:grid-cols-4">{layers.map((l, i) => <li key={l} className="rounded-md p-2 text-xs font-semibold text-white" style={{ background: colors[i] }}>L{i + 1} {l}</li>)}</ol>
      <p className="mt-2 text-xs text-muted">Each layer depends on those below it, and higher layers feed back (e.g. AI workloads drive demand for chips and power). <Link className="link" href="/">Open the interactive version</Link>.</p>
    </figure>
  );
}
