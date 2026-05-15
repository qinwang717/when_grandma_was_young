// Setup.tsx — Local onboarding: creates the first family archive in IndexedDB
// Clerk removed: no account needed, data lives on-device

import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, TreePine, Leaf, ArrowRight } from "lucide-react";
import { db } from "@/lib/local-db";
import type { LocalFamily, LocalFamilyMember } from "@/lib/local-db";

export default function Setup() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState(1);
  const [familyName, setFamilyName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!firstName.trim() || !lastName.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const familyId = (await db.families.add({
        name: familyName.trim() || "我的家庭档案",
        description: "我们共同的家庭历史和记忆。",
        createdAt: new Date().toISOString(),
      } as Omit<LocalFamily, "id">)) as number;

      const memberId = (await db.familyMembers.add({
        familyId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        linkedUserId: 1,
      } as Omit<LocalFamilyMember, "id">)) as number;

      await db.settings.put({ key: "myMemberId", value: String(memberId) });

      setLocation("/tree");
    } catch (error) {
      console.error("创建家庭档案失败：", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-md w-full bg-card p-8 rounded-3xl border border-border/60 shadow-xl relative z-10">
        {step === 1 ? (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mx-auto mb-6">
              <TreePine className="w-8 h-8" />
            </div>
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-serif font-bold text-foreground">种下你的家族树</h1>
              <p className="text-muted-foreground text-sm">
                每一个家庭档案都需要一个名字。你想叫它什么？
              </p>
            </div>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">档案名称</label>
                <Input
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="例如：王家的家庭档案"
                  className="bg-background text-lg py-6"
                  onKeyDown={(e) => e.key === "Enter" && familyName.trim() && setStep(2)}
                  autoFocus
                />
              </div>
              <Button
                onClick={() => setStep(2)}
                disabled={!familyName.trim()}
                className="w-full py-6 text-lg rounded-xl flex items-center gap-2 group"
              >
                继续
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="w-16 h-16 bg-secondary/10 text-secondary rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Leaf className="w-8 h-8" />
            </div>
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-serif font-bold text-foreground">添加你自己</h1>
              <p className="text-muted-foreground text-sm">
                你是这根枝条上的第一片叶子。先添加你的基本信息。
              </p>
            </div>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">名</label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="名"
                  className="bg-background"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">姓</label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="姓"
                  className="bg-background"
                  onKeyDown={(e) =>
                    e.key === "Enter" && firstName.trim() && lastName.trim() && handleSubmit()
                  }
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setStep(1)}
                  className="py-6 rounded-xl border-border/60"
                >
                  返回
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={!firstName.trim() || !lastName.trim() || isSubmitting}
                  className="flex-1 py-6 text-lg rounded-xl"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "完成设置"
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
