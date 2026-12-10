// The control runs inside an already authenticated Dataverse session. GC Forms only uses the
// session to decide whether saving and test submissions are enabled, so report a signed-in user.
const session = {
  user: { id: "embed-user", name: "", email: "", privileges: [], acceptableUse: true },
  expires: "9999-12-31T23:59:59.999Z",
};

export const useSession = () => ({
  data: session,
  status: "authenticated" as const,
  update: async () => session,
});

export const getSession = async () => session;
export const signOut = async () => undefined;
export const signIn = async () => undefined;
export const SessionProvider = ({ children }: { children: unknown }) => children;
