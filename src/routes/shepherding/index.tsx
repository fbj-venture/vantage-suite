import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/shepherding/")({
  component: RouteComponent,
});

function RouteComponent() {
  return <div>Hello "/shepherding/"!</div>;
}
