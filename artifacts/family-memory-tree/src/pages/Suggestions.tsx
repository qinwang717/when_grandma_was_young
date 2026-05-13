import { Upload, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Suggestions() {
  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto min-h-screen">
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground mb-2">Photo Suggestions</h1>
          <p className="text-muted-foreground">Upload photos to quickly draft memories.</p>
        </div>
        <Button className="gap-2">
          <Upload className="w-4 h-4" /> Upload
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {/* Placeholder UI for suggestions */}
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="group relative aspect-square bg-muted rounded-2xl overflow-hidden border border-border">
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-4 gap-2">
              <Button size="sm" variant="secondary" className="w-full">
                <Plus className="w-4 h-4 mr-1" /> Draft Memory
              </Button>
            </div>
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              <span className="text-xs uppercase tracking-wider font-medium opacity-50">Photo {i}</span>
            </div>
          </div>
        ))}
        
        <div className="aspect-square bg-card border border-dashed border-border rounded-2xl flex flex-col items-center justify-center text-muted-foreground hover:bg-muted/50 cursor-pointer transition-colors">
          <Upload className="w-8 h-8 mb-2 opacity-50" />
          <span className="text-sm font-medium">Add more</span>
        </div>
      </div>
    </div>
  );
}
