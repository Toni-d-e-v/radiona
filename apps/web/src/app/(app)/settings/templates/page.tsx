import { redirect } from 'next/navigation';

/** Templates moved out of settings; old links keep working. */
export default function TemplatesMovedPage() {
  redirect('/templates');
}
