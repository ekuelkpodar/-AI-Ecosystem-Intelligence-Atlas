import { PageHeader, Section } from "@/components/ui";
import { DiagramSlot } from "@/components/diagrams/registry";

export const metadata = { title: "Anatomy diagrams" };
export default function AnatomyPage() {
  return (
    <div>
      <PageHeader eyebrow="Anatomy" title="Chips and AI infrastructure, opened up" lead="Original, simplified diagrams. Select any part (mouse or keyboard) for an explanation. These are teaching illustrations, not production schematics of any product." />
      <Section title="From silicon wafer to server" id="wafer"><DiagramSlot id="chip-anatomy" /></Section>
      <Section title="How chips are patterned" id="fab"><DiagramSlot id="fab-process" /></Section>
      <Section title="Inside an advanced package" id="package"><DiagramSlot id="package-cutaway" /></Section>
      <Section title="Inside a GPU" id="gpu"><DiagramSlot id="gpu-architecture" /></Section>
      <Section title="CPU vs GPU vs TPU" id="cmp">
        <div className="grid gap-3 md:grid-cols-3 text-sm">
          {[["CPU", "A few powerful, flexible cores optimized for low-latency, branching, sequential work. In AI servers it is the host: it runs the OS, feeds data and orchestrates accelerators."], ["GPU", "Thousands of simpler parallel lanes plus matrix units, programmable through software stacks such as CUDA or ROCm. The workhorse for training and serving neural networks."], ["TPU (an AI ASIC)", "Google's application-specific accelerator built around large matrix-multiply arrays. Less general than a GPU but designed for neural-network math at scale. Other ASICs and NPUs follow similar principles."]].map(([t, d]) => <div key={t} className="card p-4"><div className="font-semibold text-navy">{t}</div><p className="mt-1">{d}</p></div>)}
        </div>
        <p className="mt-2 text-sm"><a className="link" href="/compare?ids=cmp:cpu,cmp:gpu,cmp:tpu">Compare these side by side →</a></p>
      </Section>
      <Section title="AI infrastructure: power to service" id="infra"><DiagramSlot id="datacenter-anatomy" /></Section>
      <Section title="Cooling approaches" id="cooling"><DiagramSlot id="cooling-compare" /></Section>
      <Section title="Estimate energy" id="energy"><DiagramSlot id="energy-calculator" /></Section>
    </div>
  );
}
