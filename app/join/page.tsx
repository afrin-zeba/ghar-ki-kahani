import Link from "next/link";
import { Split } from "@/components/Split";

export default function HowToJoin() {
  return (
    <Split print="friend">
      <h1>Open your invite</h1>
      <p>Someone in your family has a link for you. Open it from their message to join.</p>
      <p>Already joined? Sign in with the same email.</p>
      <Link className="btn" href="/start">Sign in</Link>
    </Split>
  );
}
