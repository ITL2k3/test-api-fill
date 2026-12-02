import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

export async function promptUserInputs(existingRl = null) {
  const ownRl = !existingRl;
  const rl = existingRl ?? readline.createInterface({ input, output });

  try {
    input.resume();

    const rawInputName = (
      await rl.question('Nhập STT và tên (vd: "105.Nguyễn Văn A", gõ "exit" để thoát): ')
    ).trim();

    if (rawInputName.toLowerCase() === "exit" || rawInputName.toLowerCase() === "q") {
      return { rawInputName: "exit", birthInput: "" };
    }

    const birthInput = (
      await rl.question('Nhập năm sinh hoặc ngày sinh (vd: "1985" hoặc "15/05/1985"): ')
    ).trim();

    if (!rawInputName) {
      throw new Error("Bạn chưa nhập STT và tên.");
    }

    return { rawInputName, birthInput };
  } finally {
    if (ownRl) {
      rl.close();
    }
  }
}