import { readFile } from "node:fs/promises";
import { resolveInside } from "./path-guard.ts";
import type { Tool } from "./ollama.ts";

export async function readFileTool(root: string, requested: string): Promise<string> {
    const target = resolveInside(root, requested);
    if (target === null) return `작업 폴더 밖 경로는 읽을 수 없어요: ${requested}`;
    const readData = await readFile(target, 'utf8');
    return readData;
}


export const READ_FILE_TOOL: Tool = {
    "type": "function",
    "function": {
        "name": "read_file",
        "description": "작업 폴더 안의 텍스트 파일을 읽어 내용을 돌려준다",
        "parameters": {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "작업 폴더 기준 상대 경로"
                }
            },
            "required": [
                "path"
            ]
        }
    }
}