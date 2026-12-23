import { createFileRoute } from "@tanstack/react-router";
import { FactTailor } from "@/components/fact-tailor";

export const Route = createFileRoute("/")({ component: FactTailor });
