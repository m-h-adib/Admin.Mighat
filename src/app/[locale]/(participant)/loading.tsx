export default function Loading() {
  return (
    <div aria-busy className="animate-pulse">
      <div className="h-52 rounded-card-lg bg-green-900/10" />
      <div className="mt-4 grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-22 rounded-box bg-white shadow-card" />
        ))}
      </div>
      <div className="mt-6 h-6 w-40 rounded-md bg-green-900/6" />
      <div className="mt-3 flex flex-col gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-24 rounded-box bg-white shadow-card" />
        ))}
      </div>
    </div>
  );
}
