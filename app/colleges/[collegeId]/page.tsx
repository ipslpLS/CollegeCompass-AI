import { CollegeWorkspace } from "@/components/features";
export default async function CollegePage({ params, searchParams }: { params: Promise<{ collegeId: string }>; searchParams: Promise<{ collectionId?: string }> }) { const [{ collegeId }, { collectionId }] = await Promise.all([params, searchParams]); return <CollegeWorkspace collegeId={collegeId} collectionId={collectionId} />; }
