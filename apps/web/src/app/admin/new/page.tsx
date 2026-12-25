import { StepHeading } from "@/components/step-heading";
import { NewRestaurantForm } from "./new-restaurant-form";

export default function NewRestaurantPage() {
  return (
    <>
      <StepHeading step={1} title="Name your restaurant" />
      <NewRestaurantForm rootDomain={process.env.ROOT_DOMAIN || "localhost"} />
    </>
  );
}
