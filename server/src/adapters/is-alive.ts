import { hasErrorCode } from "./folder-config.ts";

/** この番号のプロセスが、まだ動いているか。 */
export const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // ほかの人のプロセスなら、動いていても知らせを送れない。
    return hasErrorCode(error, "EPERM");
  }
};
