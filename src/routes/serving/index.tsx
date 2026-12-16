import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/serving/")({
  component: RouteComponent,
});

function RouteComponent() {
  return <div>Hello "/serving/"!</div>;
}
