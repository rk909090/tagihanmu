import { redirect } from "next/navigation";

// "/" biasanya sudah dialihkan oleh proxy; ini cadangan.
export default function Home() {
  redirect("/dashboard");
}
