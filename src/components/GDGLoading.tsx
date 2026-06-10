export const GDGLoading = ({ className = "" }: { className?: string }) => (
  <div className={`flex items-center gap-1 ${className}`}>
    <span className="w-1.5 h-1.5 rounded-full bg-[#4285F4] animate-bounce" style={{ animationDelay: '0ms' }}></span>
    <span className="w-1.5 h-1.5 rounded-full bg-[#EA4335] animate-bounce" style={{ animationDelay: '150ms' }}></span>
    <span className="w-1.5 h-1.5 rounded-full bg-[#FBBC04] animate-bounce" style={{ animationDelay: '300ms' }}></span>
    <span className="w-1.5 h-1.5 rounded-full bg-[#34A853] animate-bounce" style={{ animationDelay: '450ms' }}></span>
  </div>
);
