"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";

const loading = () => <div className="h-48 animate-pulse rounded-xl bg-paper-2" aria-label="Loading interactive" />;
const hw = (k: string) => dynamic(() => import("./hardware-diagrams").then((m) => (m as unknown as Record<string, ComponentType>)[k]), { loading });
const toy = (k: string) => dynamic(() => import("./algorithm-toys").then((m) => (m as unknown as Record<string, ComponentType>)[k]), { loading });
const lab = (k: string) => dynamic(() => import("./labs").then((m) => (m as unknown as Record<string, ComponentType>)[k]), { loading });

const exp = (k: string) => dynamic(() => import("./explainers").then((m) => (m as unknown as Record<string, ComponentType>)[k]), { loading });

/** Keys referenced by lessons (`diagram` / `interaction`) and by lab pages. */
export const DIAGRAMS: Record<string, { title: string; kind: "diagram" | "explainer" | "lab"; C: ComponentType }> = {
  "value-chain": { title: "The eight-layer value chain", kind: "diagram", C: hw("ValueChainMini") },
  "chip-anatomy": { title: "From wafer to server", kind: "diagram", C: hw("ChipAnatomy") },
  "fab-process": { title: "Inside a fab: the patterning loop", kind: "diagram", C: hw("FabProcess") },
  "package-cutaway": { title: "Advanced package cutaway", kind: "diagram", C: hw("PackageCutaway") },
  "gpu-architecture": { title: "Simplified GPU architecture", kind: "diagram", C: hw("GpuArchitecture") },
  "datacenter-anatomy": { title: "AI infrastructure anatomy", kind: "diagram", C: hw("DatacenterAnatomy") },
  "cooling-compare": { title: "Cooling approaches", kind: "diagram", C: hw("CoolingCompare") },
  "training-vs-inference": { title: "Training vs inference", kind: "diagram", C: hw("TrainingVsInference") },
  "robot-pipeline": { title: "Robot pipeline", kind: "diagram", C: hw("RobotPipeline") },
  "agent-loop": { title: "Agent loop", kind: "explainer", C: toy("AgentLoop") },
  "rag-flow": { title: "Retrieval-augmented generation", kind: "explainer", C: toy("RagFlow") },
  "matrix-multiply": { title: "Matrix multiplication", kind: "explainer", C: toy("MatrixMultiply") },
  "forward-pass": { title: "Neural network forward pass", kind: "explainer", C: toy("ForwardPass") },
  "gradient-descent": { title: "Gradient descent", kind: "explainer", C: toy("GradientDescentViz") },
  tokenization: { title: "Tokenization & embeddings", kind: "explainer", C: toy("TokenizationViz") },
  attention: { title: "Attention weights", kind: "explainer", C: toy("AttentionViz") },
  "moe-router": { title: "Mixture-of-experts router", kind: "explainer", C: exp("MoeRouter") },
  quantization: { title: "Quantization", kind: "explainer", C: exp("QuantizationViz") },
  "kv-cache": { title: "KV-cache growth", kind: "explainer", C: exp("KvCacheViz") },
  "lithography-resolution": { title: "Lithography resolution", kind: "explainer", C: exp("LithographyCalc") },
  "rl-gridworld": { title: "Reinforcement learning gridworld", kind: "explainer", C: toy("RLGridworld") },
  "sensor-fusion": { title: "Sensor fusion & localization", kind: "explainer", C: toy("SensorFusionViz") },
  "energy-calculator": { title: "Energy classroom", kind: "lab", C: lab("EnergyLab") },
  "compute-roofline": { title: "Compute classroom", kind: "lab", C: lab("ComputeLab") },
  "supply-sim": { title: "Fictional supply capacity classroom", kind: "lab", C: lab("SupplyLab") },
  "adoption-curve": { title: "Technology adoption classroom", kind: "lab", C: lab("AdoptionLab") },
  "throughput-latency": { title: "Training/inference tradeoff classroom", kind: "lab", C: lab("ThroughputLab") },
  "network-centrality": { title: "Network science classroom", kind: "lab", C: lab("NetworkLab") },
};

export function DiagramSlot({ id }: { id: string }) {
  const d = DIAGRAMS[id];
  if (!d) return <p className="text-sm italic text-muted">Interactive “{id}” is planned.</p>;
  const C = d.C;
  return <C />;
}
