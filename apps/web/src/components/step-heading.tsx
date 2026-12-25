export function StepHeading({ step, title }: { step?: number; title: string }) {
  return (
    <div className="mb-8">
      {step && <p className="mb-1 text-neutral-600">Step {step} of 4</p>}
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
    </div>
  );
}
