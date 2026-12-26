"""Fit a small caption-collision text detector on original procedural sheets."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import time

os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

# [input channels, output channels, filter size, stride].
# No padding is baked into the model. The runner applies symmetric same padding.
LAYERS = [(1,8,5,2),(8,12,3,2),(12,16,3,1),(16,16,3,1),
          (16,16,3,1),(16,16,3,1),(16,16,3,1),(16,12,3,1),(12,1,1,1)]


def network():
    seq = []
    for ci,co,k,s in LAYERS:
        seq.append(nn.Conv2d(ci,co,k,s,k//2,bias=co==1))
        if co>1:
            seq.extend([nn.BatchNorm2d(co),nn.ReLU(inplace=True)])
    return nn.Sequential(*seq)


def export(net,path,thr,seed):
    # Fold the normalization into each filter, then store as [y,x,input,output].
    floats=[]
    layers=list(net.eval().children())
    for i,op in enumerate(layers):
        if not isinstance(op,nn.Conv2d):
            continue
        if op.bias is None:
            fused=nn.utils.fusion.fuse_conv_bn_eval(op,layers[i+1])
        else:
            fused=op
        floats.extend([fused.weight.detach().cpu().permute(2,3,1,0).contiguous().numpy().flatten(),
                       fused.bias.detach().cpu().numpy().flatten()])
    weights=np.concatenate(floats).astype('<f4')
    assert np.isfinite(weights).all()
    payload=dict(version=1,name='CueLedge Text 2',seed=seed,layout='HWIO,bias',layers=LAYERS,scale=127.5,
                 threshold=round(float(thr),2),parameters=len(weights),
                 weights=base64.b64encode(weights.tobytes()).decode('ascii'))
    path.write_text(json.dumps(payload,separators=(',',':'))+'\n',encoding='utf8',newline='\n')
    return len(weights)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('input',type=Path,help='raw luma and mask pairs from sheets.mjs')
    parser.add_argument('output',type=Path,help='existing directory for model and metadata')
    parser.add_argument('--epochs',type=int,default=32)
    parser.add_argument('--seed',type=int,default=991)
    parser.add_argument('--cpu',action='store_true')
    args=parser.parse_args()
    torch.manual_seed(args.seed)
    torch.set_num_threads(6)
    torch.use_deterministic_algorithms(True)
    torch.backends.cudnn.benchmark=False
    device=torch.device('cuda' if torch.cuda.is_available() and not args.cpu else 'cpu')
    batch=64
    note=json.loads(Path(str(args.input)+'.json').read_text(encoding='utf8'))
    assert note['width']==160 and note['height']==112
    with args.input.open('rb') as f:
        assert hashlib.file_digest(f,'sha256').hexdigest()==note['sha256']
    data=torch.from_numpy(np.fromfile(str(args.input),dtype=np.uint8).reshape(note['count'],2,112,160))
    n=len(data)
    assert n>=1024 and n%512==0
    train=n*7//8
    x=data[:,0:1].contiguous().to(device)
    y=F.avg_pool2d(data[:,1:2].contiguous().to(device).float()/255.,4)
    valid_x=x[train:].float()/127.5-1
    valid_y=y[train:]
    pos=torch.tensor(2.2,device=device)
    net=network().to(device=device,memory_format=torch.channels_last)
    optimizer=torch.optim.AdamW(net.parameters(),lr=.0025,weight_decay=.0003)
    lr=torch.optim.lr_scheduler.OneCycleLR(optimizer,max_lr=.004,total_steps=args.epochs*(train//batch),pct_start=.14)
    print('Backend',device,'train',train,'internal validation',n-train,flush=True)
    log=[]
    for epoch in range(args.epochs):
        net.train()
        start=time.perf_counter()
        losses=[]
        for index in torch.randperm(train,device=device).split(batch):
            inputs=x[index].float()/127.5-1
            truth=y[index]
            if torch.rand(1).item()<.35:
                inputs=-inputs
            if torch.rand(1).item()<.35:
                inputs=inputs.flip(3)
                truth=truth.flip(3)
            inputs=inputs.contiguous(memory_format=torch.channels_last)
            target=torch.clamp((truth-.025)*1.43,0,1)
            pred=net(inputs)
            p=pred.sigmoid()
            bce=F.binary_cross_entropy_with_logits(pred,target,pos_weight=pos)
            dice=1-(2*(p*target).sum()+1)/(p.sum()+target.sum()+1)
            loss=bce+.24*dice
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(),3)
            optimizer.step()
            lr.step()
            losses.append(loss.detach())

        net.eval()
        with torch.inference_mode():
            logits=torch.cat([net(z.contiguous(memory_format=torch.channels_last)) for z in valid_x.split(batch)])
            scores=logits.sigmoid()
            labels=valid_y>=.25
            n_true=labels.sum().item()
            assert n_true>0
            # Recall is important but false detections burden the teacher too.
            def measure(i):
                positive=scores>i/100.
                hits=(positive&labels).sum().item()
                precision=hits/max(1,positive.sum().item())
                recall=hits/n_true
                f15=3.25*precision*recall/max(.00001,2.25*precision+recall)
                return {'threshold':i/100.,'precision':precision,'recall':recall,'f1.5':f15}
            candidates=[measure(i) for i in range(20,91,5)]
            best=max(candidates,key=lambda row:row['f1.5'])
            avg=torch.stack(losses).mean().item()
            result={'epoch':epoch+1,'loss':avg,**best}
            log.append(result)
            print(json.dumps(result),'%.2f s'%(time.perf_counter()-start),flush=True)
    path=args.output/'model.json'
    params=export(net,path,best['threshold'],args.seed)
    # Save a numerical oracle for native vs. portable kernel comparison.
    x[train:train+4].cpu().numpy().tofile(args.output/'ref-input.bin')
    logits[:4].contiguous().cpu().numpy().astype('<f4').tofile(args.output/'ref-output.bin')
    report={'generator':note,'train':train,'internal':n-train,'pytorch':str(torch.__version__),
            'numpy':str(np.__version__),'device':str(device),'seed':args.seed,'batch':batch,'epochs':log,
            'thresholdSearch':candidates,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
            'parameters':params,'threshold':best['threshold']}
    (args.output/'fit.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    print(report['sha256'],params,best['threshold'])
    # Record a full FP32, pre-fusion reference on CPU. The GPU can use TF32
    # convolutions; retain its unaltered output separately for comparison.
    with torch.inference_mode():
        cpu=net.eval().cpu().to(memory_format=torch.contiguous_format)
        reference=cpu(valid_x[:4].cpu().contiguous())
        reference.contiguous().numpy().astype('<f4').tofile(args.output/'ref-fp32.bin')


if __name__=='__main__':
    main()
