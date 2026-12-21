import "./style.css";
export const metadata = { title: "CareerPilot AI | Job search workspace" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
