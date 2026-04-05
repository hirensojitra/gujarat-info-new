import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PartyManagerComponent } from './party-manager.component';

describe('PartyManagerComponent', () => {
  let component: PartyManagerComponent;
  let fixture: ComponentFixture<PartyManagerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PartyManagerComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(PartyManagerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
