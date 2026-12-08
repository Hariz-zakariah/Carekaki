import { PageHeader } from "../components/ui.jsx";
import ServiceGrid from "../components/ServiceGrid.jsx";

export default function Services() {
  return (
    <>
      <PageHeader title="Services" back={null} />
      <ServiceGrid all />
      <p className="pt-2 text-sm text-muted">
        Not sure where something is? Tap <b>Ask Carekaki</b> and say what you need.
      </p>
    </>
  );
}
