import { useState } from "react";
import { useCreateFamily, useCreateFamilyMember, useListFamilies } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUser } from "@clerk/react";
import { Loader2, TreePine, Leaf, ArrowRight } from "lucide-react";

export default function Setup() {
  const { user } = useUser();
  const [, setLocation] = useLocation();
  const { refetch } = useListFamilies();
  
  const createFamily = useCreateFamily();
  const createMember = useCreateFamilyMember();

  const [step, setStep] = useState(1);
  const [familyName, setFamilyName] = useState("");
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleNext = () => setStep(2);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // 1. Create the Family
      const family = await createFamily.mutateAsync({
        data: {
          name: familyName || "My Family Archive",
          description: "Our shared family history and memories."
        }
      });

      // 2. Create the first Family Member (the user)
      await createMember.mutateAsync({
        familyId: family.id,
        data: {
          firstName,
          lastName,
          profilePhotoUrl: user?.imageUrl,
          // Since user is creating the family, we can link them later or assume they are the owner based on API
        }
      });

      await refetch();
      setLocation("/tree");
    } catch (error) {
      console.error("Failed to setup family:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>
      
      <div className="max-w-md w-full bg-card p-8 rounded-3xl border border-border/60 shadow-xl relative z-10">
        
        {step === 1 ? (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mx-auto mb-6">
              <TreePine className="w-8 h-8" />
            </div>
            
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-serif font-bold text-foreground">Plant Your Tree</h1>
              <p className="text-muted-foreground text-sm">Every family archive needs a name. What should we call yours?</p>
            </div>

            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Archive Name</label>
                <Input 
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="e.g. The Smith Family Archive"
                  className="bg-background text-lg py-6"
                />
              </div>
              <Button 
                onClick={handleNext} 
                disabled={!familyName.trim()} 
                className="w-full py-6 text-lg rounded-xl flex items-center gap-2 group"
              >
                Continue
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
              <h1 className="text-2xl font-serif font-bold text-foreground">Add Yourself</h1>
              <p className="text-muted-foreground text-sm">You are the first leaf on this branch. Let's add your details.</p>
            </div>

            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">First Name</label>
                <Input 
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="bg-background"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Last Name</label>
                <Input 
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="bg-background"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button variant="outline" onClick={() => setStep(1)} className="py-6 rounded-xl border-border/60">
                  Back
                </Button>
                <Button 
                  onClick={handleSubmit} 
                  disabled={!firstName.trim() || !lastName.trim() || isSubmitting} 
                  className="flex-1 py-6 text-lg rounded-xl"
                >
                  {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Complete Setup"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
