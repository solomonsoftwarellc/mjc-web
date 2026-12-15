import MegillahProviders from "./_components/MegillahProviders";

export default function MegillahLayout({ children }: { children: React.ReactNode }) {
  return <MegillahProviders>{children}</MegillahProviders>;
}
