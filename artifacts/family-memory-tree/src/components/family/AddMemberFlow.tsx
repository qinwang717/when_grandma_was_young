import { useMemo, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type FamilyMemberDraft = {
  id?: string;
  officialName?: string;
  knownAs?: string;
  photoUrl?: string;
  relationToCurrentPOV?: string;
  relationToSelectedMember?: string;
  selectedExistingMemberId?: string;
  memoryLine?: string;
  solarBirthday?: string;
  lunarBirthday?: string;
  deathDate?: string;
  genderIdentity?: string;
  alternativeNames?: string[];
  hometown?: string;
  placeOfBirth?: string;
  placeOfResidency?: string;
  migrationRoute?: string;
  languages?: string[];
  occupation?: string;
  education?: string;
  importantLifeEra?: string;
  povSpecificNickname?: string;
  familyTitle?: string;
  relationshipNotes?: string;
  longerMemoryText?: string;
  sharedMemory?: string;
  archiveTags?: string[];
  isPrivateSensitive?: boolean;
};

type AnchorMember = {
  id: number;
  firstName: string;
  lastName: string;
  nickname?: string | null;
};

type AddMemberFlowProps = {
  anchorMember: AnchorMember | null;
  perspectiveMemberName?: string;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (draft: FamilyMemberDraft) => Promise<void> | void;
};

const RELATIONSHIP_OPTIONS = [
  "Biological Mother",
  "Biological Father",
  "Mother",
  "Father",
  "Step Mother",
  "Step Father",
  "Grandmother",
  "Grandfather",
  "Auntie",
  "Uncle",
  "Sister",
  "Brother",
  "Cousin",
  "Partner / Spouse",
  "Child",
  "Other",
];

const ARCHIVE_TAGS = [
  "Migration",
  "Childhood",
  "War / History",
  "Family Saying",
  "Work",
  "Love",
  "Food",
  "Important Object",
];

const emptyDraft: FamilyMemberDraft = {
  officialName: "",
  knownAs: "",
  photoUrl: "",
  relationToCurrentPOV: "",
  relationToSelectedMember: "Child",
  memoryLine: "",
  solarBirthday: "",
  lunarBirthday: "",
  deathDate: "",
  genderIdentity: "",
  alternativeNames: [],
  hometown: "",
  placeOfBirth: "",
  placeOfResidency: "",
  migrationRoute: "",
  languages: [],
  occupation: "",
  education: "",
  importantLifeEra: "",
  povSpecificNickname: "",
  familyTitle: "",
  relationshipNotes: "",
  longerMemoryText: "",
  sharedMemory: "",
  archiveTags: [],
  isPrivateSensitive: false,
};

const splitList = (value?: string) =>
  value
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean) ?? [];

const joinList = (value?: string[]) => value?.join(", ") ?? "";

function TextArea({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <textarea
      id={id}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="min-h-[92px] w-full rounded-2xl border border-[#D4C4A8]/70 bg-white/70 px-3 py-2 text-sm text-[#2D1A08] outline-none placeholder:text-[#A89070]/70 focus:border-[#C95C3F] focus:ring-2 focus:ring-[#C95C3F]/15"
    />
  );
}

function ArchiveSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-[#D4C4A8]/55 bg-white/45 p-4 shadow-sm">
      <h3 className="font-serif text-base font-bold text-[#2D1A08]">{title}</h3>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  id: string;
  label: string;
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-[#6B4020]">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="rounded-2xl border-[#D4C4A8]/70 bg-white/70 text-[#2D1A08] placeholder:text-[#A89070]/70"
      />
    </div>
  );
}

export function AddMemberFlow({
  anchorMember,
  perspectiveMemberName,
  isSaving,
  onCancel,
  onSave,
}: AddMemberFlowProps) {
  const [mode, setMode] = useState<"quick" | "details">("quick");
  const [draft, setDraft] = useState<FamilyMemberDraft>(emptyDraft);

  const anchorName = useMemo(() => {
    if (!anchorMember) return "this person";
    return `${anchorMember.firstName} ${anchorMember.lastName}`.trim() || anchorMember.nickname || "this person";
  }, [anchorMember]);

  if (!anchorMember) return null;

  const updateDraft = (patch: Partial<FamilyMemberDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };

  const draftWithAnchor: FamilyMemberDraft = {
    ...draft,
    selectedExistingMemberId: String(anchorMember.id),
  };
  const selectedRelationship = draft.relationToSelectedMember || "Child";
  const detailsTitle = `${anchorName}'s ${selectedRelationship}`;
  const canSave = !!(draft.officialName?.trim() || draft.knownAs?.trim());

  const save = () => {
    if (!canSave) return;
    onSave(draftWithAnchor);
  };

  return (
    <div
      data-tree-ui="true"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#2D1A08]/35 px-3 py-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-[2px] sm:px-6 sm:py-[calc(1.5rem+env(safe-area-inset-top))] sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      onMouseDown={(event) => event.stopPropagation()}
      onMouseMove={(event) => event.stopPropagation()}
      onMouseUp={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchMove={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <div className="mx-auto flex max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-[#D4C4A8]/70 bg-[#FDFAF5]/95 shadow-2xl sm:max-h-[calc(100dvh-3rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-4 border-b border-[#D4C4A8]/40 px-5 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B5A080]">
              {mode === "quick" ? "Quick Add Member" : "Detailed Archive Info"}
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-[#2D1A08]">
              {mode === "quick" ? `Related to ${anchorName}` : detailsTitle}
            </h2>
            <p className="mt-1 text-xs text-[#7A5C38]">
              Start with what you remember. One sentence is enough to begin.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#9B8B7A] transition-colors hover:bg-[#E8DDD0]/70"
            aria-label="Close add member form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] [-webkit-overflow-scrolling:touch]">
          {mode === "quick" ? (
            <div className="space-y-4">
              <div className="rounded-3xl border border-[#D4C4A8]/55 bg-white/45 p-4 shadow-sm">
                <p className="text-sm text-[#6B4020]">
                  You can always add more later. It’s okay if you don’t know the exact date.
                </p>
              </div>

              <Field
                id="quick-photo-url"
                label="Photo optional"
                value={draft.photoUrl}
                onChange={(photoUrl) => updateDraft({ photoUrl })}
                placeholder="Paste a local/photo URL later if you have one"
              />
              <Field
                id="quick-official-name"
                label="Official Name"
                value={draft.officialName}
                onChange={(officialName) => updateDraft({ officialName })}
                placeholder="Full name if known"
              />
              <Field
                id="quick-known-as"
                label="Known As / Nickname"
                value={draft.knownAs}
                onChange={(knownAs) => updateDraft({ knownAs })}
                placeholder="What the family calls them"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#6B4020]">Relationship to current POV</Label>
                  <Select
                    value={draft.relationToCurrentPOV || undefined}
                    onValueChange={(relationToCurrentPOV) => updateDraft({ relationToCurrentPOV })}
                  >
                    <SelectTrigger className="rounded-2xl border-[#D4C4A8]/70 bg-white/70">
                      <SelectValue placeholder={perspectiveMemberName ? `Related to ${perspectiveMemberName}` : "Choose if known"} />
                    </SelectTrigger>
                    <SelectContent>
                      {RELATIONSHIP_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>{option}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#6B4020]">Relationship to selected existing member</Label>
                  <Select
                    value={draft.relationToSelectedMember || "Child"}
                    onValueChange={(relationToSelectedMember) => updateDraft({ relationToSelectedMember })}
                  >
                    <SelectTrigger className="rounded-2xl border-[#D4C4A8]/70 bg-white/70">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RELATIONSHIP_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>{option}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="quick-memory-line" className="text-xs font-semibold text-[#6B4020]">
                  One sentence memory line optional
                </Label>
                <TextArea
                  id="quick-memory-line"
                  value={draft.memoryLine}
                  onChange={(memoryLine) => updateDraft({ memoryLine })}
                  placeholder="A tiny thing you remember about them…"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <ArchiveSection title="Relationship">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#6B4020]">Relationship to {anchorName}</Label>
                  <Select
                    value={selectedRelationship}
                    onValueChange={(relationToSelectedMember) => updateDraft({ relationToSelectedMember })}
                  >
                    <SelectTrigger className="rounded-2xl border-[#D4C4A8]/70 bg-white/70">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RELATIONSHIP_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>{option}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-[#7A5C38]">
                    This sets the archive title above and the family-tree link created when you save.
                  </p>
                </div>
              </ArchiveSection>

              <ArchiveSection title="Name">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    id="details-official-name"
                    label="Official Name"
                    value={draft.officialName}
                    onChange={(officialName) => updateDraft({ officialName })}
                    placeholder="Full name if known"
                  />
                  <Field
                    id="details-known-as"
                    label="Known As / Nickname"
                    value={draft.knownAs}
                    onChange={(knownAs) => updateDraft({ knownAs })}
                    placeholder="What the family calls them"
                  />
                  <Field
                    id="details-alt-names"
                    label="Alternative names"
                    value={joinList(draft.alternativeNames)}
                    onChange={(value) => updateDraft({ alternativeNames: splitList(value) })}
                    placeholder="Separate names with commas"
                  />
                  <Field
                    id="details-photo-url"
                    label="Photo optional"
                    value={draft.photoUrl}
                    onChange={(photoUrl) => updateDraft({ photoUrl })}
                    placeholder="Paste a local/photo URL later if you have one"
                  />
                </div>
                <p className="text-xs text-[#7A5C38]">
                  Names you already typed in Quick Add stay here, so you can refine them before saving.
                </p>
              </ArchiveSection>

              <ArchiveSection title="Identity">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field id="details-solar-birthday" label="Solar birthday" value={draft.solarBirthday} onChange={(solarBirthday) => updateDraft({ solarBirthday })} type="date" />
                  <Field id="details-lunar-birthday" label="Lunar birthday" value={draft.lunarBirthday} onChange={(lunarBirthday) => updateDraft({ lunarBirthday })} placeholder="e.g. 农历八月十五" />
                  <Field id="details-death-date" label="Death date" value={draft.deathDate} onChange={(deathDate) => updateDraft({ deathDate })} type="date" />
                </div>
                <Field id="details-gender" label="Gender / identity" value={draft.genderIdentity} onChange={(genderIdentity) => updateDraft({ genderIdentity })} placeholder="Optional" />
              </ArchiveSection>

              <ArchiveSection title="Location / Life Details">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field id="details-hometown" label="Hometown" value={draft.hometown} onChange={(hometown) => updateDraft({ hometown })} />
                  <Field id="details-place-birth" label="Place of Birth" value={draft.placeOfBirth} onChange={(placeOfBirth) => updateDraft({ placeOfBirth })} />
                  <Field id="details-residency" label="Place of Residency" value={draft.placeOfResidency} onChange={(placeOfResidency) => updateDraft({ placeOfResidency })} />
                  <Field id="details-languages" label="Languages" value={joinList(draft.languages)} onChange={(value) => updateDraft({ languages: splitList(value) })} placeholder="Separate with commas" />
                  <Field id="details-occupation" label="Occupation" value={draft.occupation} onChange={(occupation) => updateDraft({ occupation })} />
                  <Field id="details-education" label="Education" value={draft.education} onChange={(education) => updateDraft({ education })} />
                </div>
                <Field id="details-era" label="Important life era" value={draft.importantLifeEra} onChange={(importantLifeEra) => updateDraft({ importantLifeEra })} placeholder="e.g. Reform era, wartime childhood" />
                <div className="space-y-1.5">
                  <Label htmlFor="details-migration-route" className="text-xs font-semibold text-[#6B4020]">Migration route / lived places</Label>
                  <TextArea id="details-migration-route" value={draft.migrationRoute} onChange={(migrationRoute) => updateDraft({ migrationRoute })} placeholder="Places they lived, moved through, or returned to" />
                </div>
              </ArchiveSection>

              <ArchiveSection title="Relationship Details">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field id="details-pov-nickname" label="POV-specific nickname" value={draft.povSpecificNickname} onChange={(povSpecificNickname) => updateDraft({ povSpecificNickname })} />
                  <Field id="details-family-title" label="Family title" value={draft.familyTitle} onChange={(familyTitle) => updateDraft({ familyTitle })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="details-relationship-notes" className="text-xs font-semibold text-[#6B4020]">Relationship notes</Label>
                  <TextArea id="details-relationship-notes" value={draft.relationshipNotes} onChange={(relationshipNotes) => updateDraft({ relationshipNotes })} />
                </div>
              </ArchiveSection>

              <ArchiveSection title="Memories">
                <div className="space-y-1.5">
                  <Label htmlFor="details-longer-memory" className="text-xs font-semibold text-[#6B4020]">Longer memory text</Label>
                  <TextArea id="details-longer-memory" value={draft.longerMemoryText} onChange={(longerMemoryText) => updateDraft({ longerMemoryText })} placeholder="Write as much or as little as you remember" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="details-shared-memory" className="text-xs font-semibold text-[#6B4020]">Shared memory</Label>
                  <TextArea id="details-shared-memory" value={draft.sharedMemory} onChange={(sharedMemory) => updateDraft({ sharedMemory })} placeholder="Something others in the family also remember" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-[#6B4020]">Archive tags</Label>
                  <div className="flex flex-wrap gap-2">
                    {ARCHIVE_TAGS.map((tag) => {
                      const selected = draft.archiveTags?.includes(tag) ?? false;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => updateDraft({ archiveTags: selected ? draft.archiveTags?.filter((item) => item !== tag) : [...(draft.archiveTags ?? []), tag] })}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${selected ? "border-[#C95C3F] bg-[#C95C3F] text-white" : "border-[#D4C4A8]/70 bg-white/60 text-[#6B4020]"}`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </ArchiveSection>

              <ArchiveSection title="Privacy">
                <label className="flex items-start gap-3 rounded-2xl border border-[#D4C4A8]/55 bg-[#FDFAF5]/70 p-3 text-sm text-[#6B4020]">
                  <input
                    type="checkbox"
                    checked={!!draft.isPrivateSensitive}
                    onChange={(event) => updateDraft({ isPrivateSensitive: event.target.checked })}
                    className="mt-1"
                  />
                  <span>
                    <strong className="block text-[#2D1A08]">Private / sensitive</strong>
                    This archive stays local on this device. No login or cloud sync is required.
                  </span>
                </label>
              </ArchiveSection>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-[#D4C4A8]/40 px-5 py-4 sm:flex-row">
          {mode === "quick" ? (
            <>
              <button
                type="button"
                onClick={save}
                disabled={!canSave || isSaving}
                className="rounded-2xl bg-[#C95C3F] px-4 py-3 text-sm font-semibold text-[#FFF8F0] transition-opacity disabled:opacity-45 sm:flex-1"
              >
                {isSaving ? "Saving…" : "Save Family Member"}
              </button>
              <button
                type="button"
                onClick={() => setMode("details")}
                className="rounded-2xl border border-[#D4C4A8] bg-white/55 px-4 py-3 text-sm font-semibold text-[#4A2E0E] sm:flex-1"
              >
                Add More Details
              </button>
              <button type="button" onClick={onCancel} className="px-4 py-3 text-sm font-medium text-[#7A5C38]">
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={save}
                disabled={!canSave || isSaving}
                className="rounded-2xl bg-[#C95C3F] px-4 py-3 text-sm font-semibold text-[#FFF8F0] transition-opacity disabled:opacity-45 sm:flex-1"
              >
                {isSaving ? "Saving…" : "Save Details"}
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!canSave || isSaving}
                className="rounded-2xl border border-[#D4C4A8] bg-white/55 px-4 py-3 text-sm font-semibold text-[#4A2E0E] transition-opacity disabled:opacity-45 sm:flex-1"
              >
                Save & Continue Later
              </button>
              <button type="button" onClick={() => setMode("quick")} className="px-4 py-3 text-sm font-medium text-[#7A5C38]">
                Back to Quick Add
              </button>
              <button type="button" onClick={onCancel} className="px-4 py-3 text-sm font-medium text-[#7A5C38]">
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
