import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { PassThrough } from 'node:stream';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Security dependency regression only. No application upload route, server or DB.
const platformRequire = createRequire(require.resolve('@nestjs/platform-express/package.json'));
const multer = platformRequire('multer');

describe('bounded dependency security remediation', () => {
  it('NestJS resolves same-major patched Multer without framework major change', () => {
    expect(platformRequire('multer/package.json').version).toBe('2.5.0');
    expect(platformRequire('@nestjs/platform-express/package.json').version).toBe('11.2.8');
  });

  it('current minimal API does not register multipart/interceptor/filter surface', () => {
    const files=['main.ts','app.module.ts','health/health.controller.ts'];
    const source=files.map(file=>readFileSync(resolve(process.cwd(),'src',file),'utf8')).join('\n');
    expect(source).not.toMatch(/FileInterceptor|FilesInterceptor|FileFieldsInterceptor|AnyFilesInterceptor|MulterModule|fileFilter|@Post\(/);
    expect(source).toContain("@Get('health')");
  });

  it('late asynchronous fileFilter completion after teardown cannot crash parser', async () => {
    // Adapted narrowly from upstream v2.5.0 regression. All data is synthetic,
    // in-memory, no disk storage or HTTP listener. No attack against local API.
    const req = new PassThrough() as PassThrough & { headers: Record<string,string>; files?: unknown[] };
    const filterError = new Error('synthetic file rejected');
    const boundary='S0SecurityRegression';
    const body=[`--${boundary}`,'Content-Disposition: form-data; name="first"; filename="first.txt"','Content-Type: text/plain','','a',`--${boundary}`,'Content-Disposition: form-data; name="second"; filename="second.txt"','Content-Type: text/plain','','b'].join('\r\n');
    let resumeFilter: ((error: Error|null,accept?:boolean)=>void)|undefined;
    let parser: PassThrough|undefined;
    let calls=0;
    const completed=new Promise<void>((resolveDone,reject)=>{
      const upload=multer({
        fileHwm:1,
        streamHandler:(request: PassThrough,p: PassThrough)=>{parser=p;request.pipe(p);},
        fileFilter:(request:PassThrough,file:{fieldname:string},cb:(error:Error|null,accept?:boolean)=>void)=>{
          if(file.fieldname==='first')resumeFilter=cb;
          else request.once('end',()=>setImmediate(()=>cb(filterError)));
        },
      }).any();
      req.headers={'content-type':`multipart/form-data; boundary=${boundary}`,'content-length':String(Buffer.byteLength(body))};
      upload(req,null,(error:Error)=>{
        calls++;
        try {expect(error).toBe(filterError);expect(resumeFilter).toBeTypeOf('function');}
        catch(failure){reject(failure);return;}
        setImmediate(()=>{
          parser?.once('close',()=>{
            try{expect(calls).toBe(1);expect(req.files).toEqual([]);resolveDone();}catch(failure){reject(failure);}
          });
          // No added error listener that could mask the upstream failure.
          resumeFilter?.(null,true);
        });
      });
      req.end(body);
    });
    await completed;
  },5000);
});
