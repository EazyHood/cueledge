// A small HWC convolution kernel. There is no allocator or file access.
// All addresses are offsets into memory owned by the JS runner. Hidden
// activations and weights are four-float aligned. Edges use zero padding.
typedef float f4 __attribute__((vector_size(16)));

static inline f4 relu(f4 x) {
  return __builtin_wasm_max_f32x4(x, (f4){0,0,0,0});
}

void conv(const float *restrict x, float *restrict out, const float *restrict weights,
          int w, int h, int ni, int no, int k, int stride) {
  const int dw=w/stride, dh=h/stride, pad=k/2;
  const float *bias=weights+k*k*ni*no;
  if (no==1) { // Final signed 1x1 readout. No ReLU.
    for (int p=0;p<w*h;p++) {
      float s=*bias;
      for(int i=0;i<ni;i++) s+=x[p*ni+i]*weights[i];
      out[p]=s;
    }
    return;
  }
  for (int y=0;y<dh;y++) {
    int top=stride*y-pad;
    for (int u=0;u<dw;u++) {
      int left=stride*u-pad;
      const f4 *b=(const f4 *)bias;
      f4 a0=b[0],a1=b[1],a2={0},a3={0};
      if(no>=12) a2=b[2];
      if(no==16) a3=b[3];
      for(int j=0;j<k;j++) {
        const int yy=top+j;
        if((unsigned)yy>=(unsigned)h) continue;
        int l=left<0?-left:0;
        int r=left+k>w?w-left:k;
        const float *row=x+(yy*w+left+l)*ni;
        const f4 *coeff=(const f4 *)(weights+(j*k+l)*ni*no);
        for (int i=0;i<(r-l)*ni;i++) {
          float val=row[i];
          f4 t={val,val,val,val};
          a0+=t*coeff[0];
          a1+=t*coeff[1];
          if(no>=12)a2+=t*coeff[2];
          if(no==16)a3+=t*coeff[3];
          coeff+=no/4;
        }
      }
      f4 *dest=(f4 *)(out+(y*dw+u)*no);
      dest[0]=relu(a0);
      dest[1]=relu(a1);
      if(no>=12)dest[2]=relu(a2);
      if(no==16)dest[3]=relu(a3);
    }
  }
}
