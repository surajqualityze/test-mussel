import type { ScanOutcome } from "@/types/domain/attendance";
import type { GymId } from "@/types/primitives";

export type PassKind="member"|"trainer";
export interface ScanIdentity { id:string; name:string; code:string; inside:boolean }
export type ScanResponse = {status:"expired"|"replayed"|"wrong_kind"|"invalid"|"changed"|"checked_out"|"shift_started"|"shift_ended"|"closed"} |
  {status:"visit"; outcome:ScanOutcome};

export interface DeskScanner {
  trainers(gym:GymId):Promise<ScanIdentity[]>;
  issue(gym:GymId,kind:PassKind,id:string):Promise<{code:string;person:ScanIdentity}>;
  confirm(gym:GymId,kind:PassKind,code:string,inside:boolean):Promise<ScanResponse>;
}
