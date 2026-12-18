import Image from "next/image";

// Figma 22:444 and 22:596 share both masks and the existing demo photo (FQ-02).
export function MemberAuthBackdrop({ photo }: { photo: string }) {
  return (
    <div aria-hidden className="fixed inset-0 -z-10">
      <Image src={photo} alt="" fill sizes="100vw" className="object-cover" />
      <div className="absolute inset-0 bg-linear-to-b from-bg/0 from-30% to-bg/70" />
      <div className="absolute inset-0 bg-bg/38" />
    </div>
  );
}
