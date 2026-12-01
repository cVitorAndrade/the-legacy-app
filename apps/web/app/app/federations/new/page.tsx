import { redirect } from "next/navigation";
import { WIZARD_ROUTES } from "./_shared/wizard-steps";

export default function CreateNewFederationIndexPage() {
  redirect(WIZARD_ROUTES.setup);
}
