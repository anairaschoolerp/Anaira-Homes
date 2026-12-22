import {NextResponse} from "next/server";
export const runtime="nodejs";
export async function POST(){
 return NextResponse.json({error:"Online payments are not supported. Customers pay the property or vehicle owner directly."},{status:410});
}
