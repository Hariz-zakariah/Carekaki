import { PageHeader } from "../components/ui.jsx";
import ServiceGrid from "../components/ServiceGrid.jsx";

export default function Services() {
  return (
    <>
      <PageHeader title="Services" back={null} />
      {/* pt-6: more breathing room under the header bar */}
      <div className="pt-6">
        <ServiceGrid all />
      </div>
      <p className="pt-4 text-sm text-muted">
        Not sure where something is? Tap <b>Ask Carekaki</b> and say what you need.
      </p>
    </>
  );
}
