import { createClient } from "@supabase/supabase-js";

const email = "admin@test.com";
const password = process.env.DEMO_ADMIN_PASSWORD ?? "CollegeCompassDemo!2026";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set before provisioning the demo user.");
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: userPage, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listError) throw listError;

const existingUser = userPage.users.find((user) => user.email?.toLowerCase() === email);
const userPayload = {
  email,
  password,
  email_confirm: true,
  user_metadata: { display_name: "Demo Admin" },
};

const { data: authData, error: userError } = existingUser
  ? await supabase.auth.admin.updateUserById(existingUser.id, userPayload)
  : await supabase.auth.admin.createUser(userPayload);

if (userError || !authData.user) throw userError ?? new Error("Supabase did not return the demo user.");
const userId = authData.user.id;

const { error: publicUserError } = await supabase.from("users").upsert({ id: userId, email }, { onConflict: "id" });
if (publicUserError) throw publicUserError;

const { data: profile, error: profileError } = await supabase.from("student_profiles").upsert({
  user_id: userId,
  display_name: "Demo Admin",
  graduation_year: 2027,
  country_of_residence: "Romania",
  citizenships: ["Romania"],
  curriculum: "International Baccalaureate",
  intended_degree_level: "undergraduate",
  intended_majors: ["Computer Science"],
  preferred_countries: ["Netherlands", "Canada", "United Kingdom"],
  languages: ["English", "Romanian"],
  profile_data: { onboarding_goal: "Compare fit", is_demo: true },
}, { onConflict: "user_id" }).select("id").single();
if (profileError || !profile) throw profileError ?? new Error("Unable to create the demo profile.");

const { data: scope, error: scopeLookupError } = await supabase.from("student_data_scopes").select("id").eq("user_id", userId).eq("name", "Academic fit").maybeSingle();
if (scopeLookupError) throw scopeLookupError;
if (!scope) {
  const { error: scopeError } = await supabase.from("student_data_scopes").insert({
    user_id: userId,
    name: "Academic fit",
    included_sections: ["identity", "academics", "tests", "preferences"],
    is_default: true,
  });
  if (scopeError) throw scopeError;
}

const { data: collection, error: collectionError } = await supabase.from("college_collections").upsert({
  user_id: userId,
  name: "2027 CS shortlist",
  description: "A demo collection for comparing English-taught computer science programs.",
  creation_method: "manual",
  filters_used: { is_demo: true },
}, { onConflict: "user_id,name" }).select("id").single();
if (collectionError || !collection) throw collectionError ?? new Error("Unable to create the demo collection.");

const collegeIds = [
  "d606adbd-4bb1-4dcf-af7f-6f8a91000001",
  "d606adbd-4bb1-4dcf-af7f-6f8a91000002",
  "d606adbd-4bb1-4dcf-af7f-6f8a91000004",
];
const { error: itemError } = await supabase.from("college_collection_items").upsert(
  collegeIds.map((collegeId, position) => ({ collection_id: collection.id, college_id: collegeId, added_by: "demo", position })),
  { onConflict: "collection_id,college_id" },
);
if (itemError) throw itemError;

const demoTasks = [
  { title: "Confirm English-language requirements", priority: "high", due_date: "2026-10-15" },
  { title: "Compare tuition and financial-aid options", priority: "medium", due_date: "2026-10-30" },
];
const { data: existingTasks, error: taskLookupError } = await supabase.from("action_items").select("title").eq("user_id", userId).in("title", demoTasks.map((task) => task.title));
if (taskLookupError) throw taskLookupError;
const existingTitles = new Set((existingTasks ?? []).map((task) => task.title));
const tasksToInsert = demoTasks.filter((task) => !existingTitles.has(task.title)).map((task) => ({ ...task, user_id: userId, description: "Demo task generated for the admissions workspace walkthrough." }));
if (tasksToInsert.length) {
  const { error: taskError } = await supabase.from("action_items").insert(tasksToInsert);
  if (taskError) throw taskError;
}

console.log(`Demo account is ready for ${email}.`);
