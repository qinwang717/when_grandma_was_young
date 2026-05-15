// MemoryNew.tsx — Offline-first: photos stored as base64 data URLs in IndexedDB
// useRequestUploadUrl removed; FileReader converts image to data URL locally

import { useState } from "react";
import { useLocation } from "wouter";
import { useCreateMemory, useListFamilies, useListFamilyMembers } from "@/lib/local-hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Image as ImageIcon, Loader2 } from "lucide-react";
import { Link } from "wouter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

export default function MemoryNew() {
  const [, setLocation] = useLocation();
  const { data: families } = useListFamilies();
  const activeFamilyId = families?.[0]?.id;

  const { data: members = [] } = useListFamilyMembers(activeFamilyId || 0, {
    query: { enabled: !!activeFamilyId, queryKey: ["members", activeFamilyId] },
  });

  const createMemory = useCreateMemory();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [type, setType] = useState("story");
  const [visibility, setVisibility] = useState("family");
  const [source, setSource] = useState("first_hand");
  const [confidence, setConfidence] = useState("certain");
  const [date, setDate] = useState("");
  const [locationStr, setLocationStr] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<number[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaDataUrl, setMediaDataUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Convert selected file to a base64 data URL for local storage
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setPreviewUrl(dataUrl);
      setMediaDataUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleMemberToggle = (memberId: number) => {
    setSelectedMembers((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFamilyId || !title) return;

    setIsSubmitting(true);
    try {
      await createMemory.mutateAsync({
        familyId: activeFamilyId,
        data: {
          title,
          content,
          type,
          visibility,
          source,
          confidence,
          date: date ? new Date(date).toISOString() : undefined,
          location: locationStr,
          relatedMemberIds: selectedMembers,
          mediaUrls: mediaDataUrl ? [mediaDataUrl] : [],
        },
      });
      setLocation("/memories");
    } catch (error) {
      console.error("创建记忆失败", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="sticky top-0 bg-background/80 backdrop-blur-md z-10 border-b border-border p-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/memories">
            <Button variant="ghost" size="icon" className="rounded-full">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-xl font-serif font-bold">新记忆</h1>
        </div>
        <Button onClick={handleSubmit} disabled={isSubmitting || !title}>
          {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Save
        </Button>
      </div>

      <div className="max-w-2xl mx-auto p-6 space-y-8">
        {/* Media Upload */}
        <div>
          <label className="block text-sm font-medium mb-2">照片或媒体</label>
          {previewUrl ? (
            <div className="relative w-full h-64 rounded-xl overflow-hidden bg-muted">
              <img src={previewUrl} alt="预览" className="w-full h-full object-cover" />
              <Button
                variant="secondary"
                size="sm"
                className="absolute top-2 right-2"
                onClick={() => {
                  setPreviewUrl(null);
                  setMediaDataUrl(null);
                }}
              >
                Remove
              </Button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center w-full h-40 bg-card border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-muted/50 transition-colors">
              <ImageIcon className="w-8 h-8 text-muted-foreground mb-2" />
              <span className="text-sm text-muted-foreground font-medium">
                点击上传照片
              </span>
              <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
            </label>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">标题 *</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：外婆的秘密菜谱"
              className="text-lg bg-card"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">故事或细节</label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="在这里写下这段记忆……"
              className="min-h-[150px] bg-card resize-y"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium mb-1">类型</label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="bg-card">
                <SelectValue placeholder="选择类型" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="story">故事</SelectItem>
                <SelectItem value="fact">事实</SelectItem>
                <SelectItem value="quote">一句话</SelectItem>
                <SelectItem value="photo">照片</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">日期</label>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-card"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">来源</label>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger className="bg-card">
                <SelectValue placeholder="来源" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="first_hand">我亲身经历过</SelectItem>
                <SelectItem value="heard_from">我听别人说的</SelectItem>
                <SelectItem value="unsure">我不确定</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">地点</label>
            <Input
              value={locationStr}
              onChange={(e) => setLocationStr(e.target.value)}
              placeholder="例如：巴黎，法国"
              className="bg-card"
            />
          </div>
        </div>

        {members.length > 0 && (
          <div>
            <label className="block text-sm font-medium mb-3">这段记忆和谁有关？</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto p-2 bg-card border border-border rounded-xl">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center space-x-3 p-2 hover:bg-muted/50 rounded-lg"
                >
                  <Checkbox
                    id={`member-${member.id}`}
                    checked={selectedMembers.includes(member.id)}
                    onCheckedChange={() => handleMemberToggle(member.id)}
                  />
                  <label
                    htmlFor={`member-${member.id}`}
                    className="text-sm font-medium cursor-pointer flex-1"
                  >
                    {member.firstName} {member.lastName}
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
